import Category from '../models/Category.js';

import Product from '../models/Product.js';
import mongoose from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/error.js';
import { logAdminAction } from '../services/audit.service.js';
import { deleteMediaByUrls } from '../services/media.service.js';

const normalizeName = (value) => String(value ?? '').trim();

const nextFamilyCode = async () => {
  let number = (await Category.countDocuments()) + 1;
  let code = `FAM-${String(number).padStart(3, '0')}`;
  while (await Category.exists({ code })) code = `FAM-${String(++number).padStart(3, '0')}`;
  return code;
};

const nextSubfamilyCode = async () => {
  const families = await Category.find({}, { subcategoryCodes: 1 }).lean();
  const used = new Set(families.flatMap((family) => Object.values(family.subcategoryCodes || {})));
  let number = 1;
  let code = `SF-${String(number).padStart(4, '0')}`;
  while (used.has(code)) code = `SF-${String(++number).padStart(4, '0')}`;
  return code;
};

const ensureSubfamilyCodes = async (family) => {
  const codes = Object.fromEntries(family.subcategoryCodes ?? []);
  let changed = false;
  for (const name of family.subcategories) {
    if (!codes[name]) {
      codes[name] = await nextSubfamilyCode();
      changed = true;
    }
  }
  for (const name of Object.keys(codes)) {
    if (!family.subcategories.includes(name)) { delete codes[name]; changed = true; }
  }
  if (changed) {
    family.subcategoryCodes = codes;
    await family.save();
  }
  return codes;
};

const normalizeSubcategories = (input) => {
  if (input === undefined) return undefined;
  if (!Array.isArray(input)) {
    throw new ApiError(400, 'Les sous-catégories doivent être une liste');
  }

  const seen = new Set();
  const result = [];
  for (const raw of input) {
    const value = normalizeName(raw);
    if (!value) continue;
    if (value.length > 60) {
      throw new ApiError(400, 'Une sous-catégorie ne peut pas dépasser 60 caractères');
    }
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }

  if (result.length > 30) {
    throw new ApiError(400, '30 sous-catégories maximum par famille');
  }
  return result;
};

const normalizeImageMap = (input) => {
  if (input === undefined) return undefined;
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ApiError(400, 'Images de sous-familles invalides');
  }

  const result = {};
  for (const [key, value] of Object.entries(input)) {
    const name = normalizeName(key);
    const url = normalizeName(value);
    if (name && url) result[name] = url;
  }
  return result;
};

const pruneImageMap = (map, subcategories) => {
  if (!map) return {};
  const allowed = new Set(subcategories.map((name) => name.toLowerCase()));
  return Object.fromEntries(
    Object.entries(map).filter(([key]) => allowed.has(key.toLowerCase()))
  );
};

const normalizeBannerUrls = (input) => {
  if (input === undefined) return undefined;
  if (!Array.isArray(input)) {
    throw new ApiError(400, 'Bannières de catégorie invalides');
  }
  return input
    .filter((value) => typeof value === 'string' && value.trim().length > 0)
    .map((value) => value.trim())
    .slice(0, 5);
};

/**
 * GET /api/categories — arbre des familles et sous-familles (public).
 */
export const listCategories = asyncHandler(async (_req, res) => {
  const categories = await Category.find().sort({ name: 1 });
  for (const category of categories) {
    if (!category.code || category.subcategories.some((name) => !category.subcategoryCodes?.get(name))) {
      if (!category.code) category.code = await nextFamilyCode();
      await ensureSubfamilyCodes(category);
      if (category.isModified()) await category.save();
    }
  }
  res.json(categories);
});

/** GET /api/admin/categories/:id — détail d'une famille (préremplissage du formulaire). */
export const getCategoryById = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new ApiError(400, 'Identifiant de catégorie invalide');
  }

  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new ApiError(404, 'Catégorie introuvable');
  }

  res.json(category);
});

/** POST /api/admin/categories */
export const createCategory = asyncHandler(async (req, res) => {
  const name = normalizeName(req.body.name);
  if (name.length < 2) {
    throw new ApiError(400, 'Le nom de la catégorie est requis (2 caractères minimum)');
  }

  const subcategories = normalizeSubcategories(req.body.subcategories) ?? [];
  const images = normalizeImageMap(req.body.subcategoryImages) ?? {};
  const subcategoryCodes = {};
  for (const subcategory of subcategories) subcategoryCodes[subcategory] = await nextSubfamilyCode();

  const category = await Category.create({
    code: await nextFamilyCode(),
    group: normalizeName(req.body.group),
    name,
    description: normalizeName(req.body.description),
    subcategories,
    subcategoryCodes,
    imageUrl: normalizeName(req.body.imageUrl),
    subcategoryImages: pruneImageMap(images, subcategories),
    bannerUrls: normalizeBannerUrls(req.body.bannerUrls) ?? []
  });

  await logAdminAction(req, 'category.create', category.name);

  res.status(201).json(category);
});

/**
 * PUT /api/admin/categories/:id
 * Renommer une famille met à jour les produits qui la référencent.
 */
export const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new ApiError(404, 'Catégorie introuvable');
  }

  const previousName = category.name;
  const previousImages = [
    category.imageUrl,
    ...(category.subcategoryImages ? [...category.subcategoryImages.values()] : []),
    ...(category.bannerUrls || [])
  ].filter(Boolean);
  const name = req.body.name !== undefined ? normalizeName(req.body.name) : previousName;
  if (name.length < 2) {
    throw new ApiError(400, 'Le nom de la catégorie est requis (2 caractères minimum)');
  }

  category.name = name;
  if (req.body.group !== undefined) {
    category.group = normalizeName(req.body.group);
  }
  if (req.body.description !== undefined) {
    category.description = normalizeName(req.body.description);
  }
  const subcategories = normalizeSubcategories(req.body.subcategories);
  if (subcategories !== undefined) {
    const currentCodes = Object.fromEntries(category.subcategoryCodes ?? []);
    const nextCodes = {};
    for (const subcategory of subcategories) nextCodes[subcategory] = currentCodes[subcategory] || await nextSubfamilyCode();
    category.subcategories = subcategories;
    category.subcategoryCodes = nextCodes;
  }
  if (!category.code) category.code = await nextFamilyCode();
  if (req.body.imageUrl !== undefined) {
    category.imageUrl = normalizeName(req.body.imageUrl);
  }
  const incomingImages = normalizeImageMap(req.body.subcategoryImages);
  if (incomingImages !== undefined) {
    category.subcategoryImages = pruneImageMap(
      incomingImages,
      subcategories ?? category.subcategories
    );
  }
  const banners = normalizeBannerUrls(req.body.bannerUrls);
  if (banners !== undefined) {
    category.bannerUrls = banners;
  }
  await category.save();

  const nextImages = [
    category.imageUrl,
    ...(category.subcategoryImages ? [...category.subcategoryImages.values()] : []),
    ...(category.bannerUrls || [])
  ].filter(Boolean);
  const removedImages = previousImages.filter((url) => !nextImages.includes(url));
  if (removedImages.length > 0) {
    await deleteMediaByUrls(removedImages);
  }

  if (name !== previousName) {
    await Product.updateMany({ category: previousName }, { $set: { category: name } });
  }

  await logAdminAction(req, 'category.update', name, { previousName });

  res.json(category);
});

/**
 * DELETE /api/admin/categories/:id
 * Refusé si des produits utilisent encore la famille.
 */
export const createSubcategory = asyncHandler(async (req, res) => {
  const family = await Category.findById(req.params.id);
  if (!family) throw new ApiError(404, 'Famille introuvable');
  const name = normalizeName(req.body.name);
  if (name.length < 2 || name.length > 60) throw new ApiError(400, 'Le nom doit contenir entre 2 et 60 caractères');
  if (family.subcategories.some((value) => value.toLowerCase() === name.toLowerCase())) throw new ApiError(409, 'Cette sous-famille existe déjà');
  family.subcategories.push(name);
  const codes = Object.fromEntries(family.subcategoryCodes ?? []);
  codes[name] = await nextSubfamilyCode();
  family.subcategoryCodes = codes;
  if (!family.code) family.code = await nextFamilyCode();
  await family.save();
  await logAdminAction(req, 'subcategory.create', name, { family: family.name });
  res.status(201).json(family);
});

export const updateSubcategory = asyncHandler(async (req, res) => {
  const family = await Category.findById(req.params.id);
  if (!family) throw new ApiError(404, 'Famille introuvable');
  const previousName = req.params.name;
  const index = family.subcategories.findIndex((value) => value === previousName);
  if (index < 0) throw new ApiError(404, 'Sous-famille introuvable');
  const name = normalizeName(req.body.name);
  if (name.length < 2 || name.length > 60) throw new ApiError(400, 'Le nom doit contenir entre 2 et 60 caractères');
  if (family.subcategories.some((value, current) => current !== index && value.toLowerCase() === name.toLowerCase())) throw new ApiError(409, 'Cette sous-famille existe déjà');
  family.subcategories[index] = name;
  const codes = Object.fromEntries(family.subcategoryCodes ?? []);
  if (codes[previousName]) { codes[name] = codes[previousName]; delete codes[previousName]; }
  family.subcategoryCodes = codes;
  const images = Object.fromEntries(family.subcategoryImages ?? []);
  if (images[previousName]) { images[name] = images[previousName]; delete images[previousName]; }
  family.subcategoryImages = images;
  await family.save();
  await Product.updateMany({ category: family.name, subcategory: previousName }, { $set: { subcategory: name } });
  await logAdminAction(req, 'subcategory.update', name, { family: family.name, previousName });
  res.json(family);
});

export const deleteSubcategory = asyncHandler(async (req, res) => {
  const family = await Category.findById(req.params.id);
  if (!family) throw new ApiError(404, 'Famille introuvable');
  const name = req.params.name;
  if (!family.subcategories.includes(name)) throw new ApiError(404, 'Sous-famille introuvable');
  const used = await Product.countDocuments({ category: family.name, subcategory: name });
  if (used > 0) throw new ApiError(409, `Sous-famille utilisée par ${used} produit(s) : réaffectez-les avant de la supprimer.`);
  const imageUrl = family.subcategoryImages?.get(name);
  family.subcategories = family.subcategories.filter((value) => value !== name);
  family.subcategoryCodes?.delete(name);
  family.subcategoryImages?.delete(name);
  await family.save();
  await deleteMediaByUrls([imageUrl]);
  await logAdminAction(req, 'subcategory.delete', name, { family: family.name });
  res.json(family);
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new ApiError(404, 'Catégorie introuvable');
  }

  const used = await Product.countDocuments({ category: category.name });
  if (used > 0) {
    throw new ApiError(409, `Catégorie utilisée par ${used} produit(s) : réaffectez-les avant de la supprimer.`);
  }

  await category.deleteOne();
  await logAdminAction(req, 'category.delete', category.name);

  const subImages = category.subcategoryImages ? [...category.subcategoryImages.values()] : [];
  await deleteMediaByUrls([category.imageUrl, ...subImages]);

  res.json({ deleted: true, id: category._id });
});
