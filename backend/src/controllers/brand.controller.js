import mongoose from 'mongoose';
import Brand from '../models/Brand.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/error.js';
import { logAdminAction } from '../services/audit.service.js';
import { deleteMediaByUrls } from '../services/media.service.js';

const clean = (value) => String(value ?? '').trim();

/** GET /api/brands — marques publiques (footer, produits). */
export const listBrands = asyncHandler(async (_req, res) => {
  const brands = await Brand.find().sort({ name: 1 });
  res.json(brands);
});

/** POST /api/admin/brands */
export const createBrand = asyncHandler(async (req, res) => {
  const name = clean(req.body.name);
  if (name.length < 2) {
    throw new ApiError(400, 'Le nom de la marque est requis');
  }

  const brand = await Brand.create({
    name,
    logoUrl: clean(req.body.logoUrl),
    website: clean(req.body.website)
  });

  await logAdminAction(req, 'brand.create', brand.name);
  res.status(201).json(brand);
});

/** PUT /api/admin/brands/:id */
export const updateBrand = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new ApiError(400, 'Identifiant de marque invalide');
  }

  const brand = await Brand.findById(req.params.id);
  if (!brand) throw new ApiError(404, 'Marque introuvable');

  const previousLogo = brand.logoUrl;

  if (req.body.name !== undefined) {
    const name = clean(req.body.name);
    if (name.length < 2) throw new ApiError(400, 'Le nom de la marque est requis');
    brand.name = name;
  }
  if (req.body.logoUrl !== undefined) brand.logoUrl = clean(req.body.logoUrl);
  if (req.body.website !== undefined) brand.website = clean(req.body.website);

  await brand.save();

  if (previousLogo && previousLogo !== brand.logoUrl) {
    await deleteMediaByUrls([previousLogo]);
  }

  await logAdminAction(req, 'brand.update', brand.name);
  res.json(brand);
});

/** DELETE /api/admin/brands/:id */
export const deleteBrand = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new ApiError(400, 'Identifiant de marque invalide');
  }

  const brand = await Brand.findByIdAndDelete(req.params.id);
  if (!brand) throw new ApiError(404, 'Marque introuvable');

  await deleteMediaByUrls([brand.logoUrl]);
  await logAdminAction(req, 'brand.delete', brand.name);

  res.json({ deleted: true, id: brand._id });
});
