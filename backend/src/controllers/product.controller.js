import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import CategoryGroup from '../models/CategoryGroup.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/error.js';
import { logAdminAction } from '../services/audit.service.js';
import { deleteMediaByUrls } from '../services/media.service.js';

const MAX_LIMIT = 200;

const SORTS = {
  recent: { createdAt: -1 },
  'price-asc': { price: 1 },
  'price-desc': { price: -1 }
};

/**
 * GET /api/products
 * Liste paginée du catalogue avec filtres : ?category= &search= &sort= &page= &limit=
 */
export const getProducts = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const sortKey = Object.keys(SORTS).includes(req.query.sort) ? req.query.sort : 'recent';

  const filter = {};
  if (req.query.category) {
    filter.category = String(req.query.category);
  }
  if (req.query.subcategory) {
    filter.subcategory = String(req.query.subcategory);
  }
  if (req.query.brand) {
    filter.brand = String(req.query.brand);
  }
  if (req.query.minPrice || req.query.maxPrice) {
    const price = {};
    const min = Number(req.query.minPrice);
    const max = Number(req.query.maxPrice);
    if (Number.isFinite(min) && min >= 0) price.$gte = min;
    if (Number.isFinite(max) && max >= 0) price.$lte = max;
    if (Object.keys(price).length > 0) filter.price = price;
  }
  // Filtre par catégorie de premier niveau : résolu en liste de familles.
  if (req.query.group) {
    const families = await Category.distinct('name', { group: String(req.query.group) });
    const allowed = new Set(families);

    if (typeof filter.category === 'string') {
      if (!allowed.has(filter.category)) {
        filter.category = { $in: [] };
      }
    } else {
      filter.category = { $in: families };
    }
  }
  if (req.query.search) {
    const escaped = String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.name = new RegExp(escaped, 'i');
  }

  const [products, total] = await Promise.all([
    Product.find(filter).sort(SORTS[sortKey]).skip((page - 1) * limit).limit(limit),
    Product.countDocuments(filter)
  ]);

  res.json({
    products,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit))
  });
});

/** Champs modifiables par un administrateur (liste blanche anti-mass-assignment). */
const PRODUCT_FIELDS = ['name', 'description', 'price', 'category', 'brand', 'subcategory', 'stock', 'imageUrl', 'imageUrls'];

const normalizeImageUrls = (input) => {
  if (!Array.isArray(input)) return [];
  return input
    .filter((value) => typeof value === 'string' && value.trim().length > 0)
    .map((value) => value.trim())
    .slice(0, 5);
};

const pickProductFields = (body = {}) => {
  const data = {};
  for (const key of PRODUCT_FIELDS) {
    if (body[key] !== undefined && body[key] !== null) {
      data[key] = body[key];
    }
  }
  return data;
};

const assertValidProductId = (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Identifiant de produit invalide');
  }
};

/**
 * GET /api/products/:id — détail d'un produit.
 */
export const getProductById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Identifiant de produit invalide');
  }

  const product = await Product.findById(id);
  if (!product) {
    throw new ApiError(404, 'Produit introuvable');
  }

  res.json(product);
});

/**
 * GET /api/products/categories — catégories disponibles pour les filtres.
 */
export const getCategories = asyncHandler(async (_req, res) => {
  const categories = await Product.distinct('category');
  res.json({ categories: categories.sort() });
});

/** POST /api/admin/products — création d'un produit (admin). */
export const createProduct = asyncHandler(async (req, res) => {
  const data = pickProductFields(req.body);
  if (Object.keys(data).length === 0) {
    throw new ApiError(400, 'Aucun champ de produit fourni');
  }

  if (Array.isArray(req.body.imageUrls) && req.body.imageUrls.length > 5) {
    throw new ApiError(400, '5 images maximum par produit');
  }

  if (data.imageUrls !== undefined) {
    const urls = normalizeImageUrls(data.imageUrls);
    data.imageUrls = urls;
    data.imageUrl = urls[0] || '';
  } else if (data.imageUrl) {
    data.imageUrls = [String(data.imageUrl).trim()];
  }

  const family = await Category.findOne({ name: String(data.category || '') });
  if (family && !family.code) {
    family.code = `FAM-${String((await Category.countDocuments()) + 1).padStart(3, '0')}`;
    await family.save();
  }
  const group = family?.group ? await CategoryGroup.findOne({ name: family.group }) : null;
  const groupCode = group?.code || 'CAT-000';
  const familyCode = family?.code || 'FAM-000';
  let subfamilyCode = 'SF-0000';
  if (family && data.subcategory) {
    const codes = Object.fromEntries(family.subcategoryCodes ?? []);
    if (!codes[data.subcategory]) {
      const allFamilies = await Category.find({}, { subcategoryCodes: 1 }).lean();
      const usedCodes = new Set(allFamilies.flatMap((item) => Object.values(item.subcategoryCodes || {})));
      let number = 1;
      while (usedCodes.has(`SF-${String(number).padStart(4, '0')}`)) number += 1;
      codes[data.subcategory] = `SF-${String(number).padStart(4, '0')}`;
      family.subcategoryCodes = codes;
      await family.save();
    }
    subfamilyCode = codes[data.subcategory];
  }
  const product = new Product(data);
  product.reference = `${groupCode}-${familyCode}-${subfamilyCode}-${product._id.toString().toUpperCase()}`;
  await product.save();
  await logAdminAction(req, 'product.create', product.name, { reference: product.reference, price: product.price, stock: product.stock });
  res.status(201).json(product);
});

/** PUT /api/admin/products/:id — mise à jour partielle (admin). */
export const updateProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidProductId(id);

  const data = pickProductFields(req.body);
  if (Object.keys(data).length === 0) {
    throw new ApiError(400, 'Aucun champ à mettre à jour');
  }

  if (Array.isArray(req.body.imageUrls) && req.body.imageUrls.length > 5) {
    throw new ApiError(400, '5 images maximum par produit');
  }

  if (data.imageUrls !== undefined) {
    const urls = normalizeImageUrls(data.imageUrls);
    data.imageUrls = urls;
    data.imageUrl = urls[0] || '';
  } else if (data.imageUrl !== undefined) {
    data.imageUrls = data.imageUrl ? [String(data.imageUrl).trim()] : [];
  }

  const existing = await Product.findById(id).select('imageUrl imageUrls');
  if (!existing) {
    throw new ApiError(404, 'Produit introuvable');
  }

  const product = await Product.findByIdAndUpdate(id, data, {
    new: true,
    runValidators: true,
    context: 'query'
  });
  if (!product) {
    throw new ApiError(404, 'Produit introuvable');
  }

  const previousImages = [...(existing.imageUrls || []), existing.imageUrl].filter(Boolean);
  const nextImages = [...(product.imageUrls || []), product.imageUrl].filter(Boolean);
  const removedImages = previousImages.filter((url) => !nextImages.includes(url));
  if (removedImages.length > 0) {
    await deleteMediaByUrls(removedImages);
  }

  await logAdminAction(req, 'product.update', product.name, data);
  res.json(product);
});

/** DELETE /api/admin/products/:id — suppression (admin). */
export const deleteProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidProductId(id);

  const product = await Product.findByIdAndDelete(id);
  if (!product) {
    throw new ApiError(404, 'Produit introuvable');
  }

  await logAdminAction(req, 'product.delete', product.name);
  await deleteMediaByUrls([...(product.imageUrls || []), product.imageUrl]);
  res.json({ deleted: true, id });
});
