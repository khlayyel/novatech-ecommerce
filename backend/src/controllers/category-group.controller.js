import CategoryGroup from '../models/CategoryGroup.js';
import Category from '../models/Category.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/error.js';
import { logAdminAction } from '../services/audit.service.js';
import { deleteMediaByUrls } from '../services/media.service.js';

const nextCategoryCode = async () => {
  let number = (await CategoryGroup.countDocuments()) + 1;
  let code = `CAT-${String(number).padStart(3, '0')}`;
  while (await CategoryGroup.exists({ code })) {
    number += 1;
    code = `CAT-${String(number).padStart(3, '0')}`;
  }
  return code;
};

/** GET /api/category-groups — visuels des catégories de niveau 1 (public). */
export const listCategoryGroups = asyncHandler(async (_req, res) => {
  const groups = await CategoryGroup.find().sort({ name: 1 });
  res.json(groups);
});

/** PUT /api/admin/category-groups { name, imageUrl } — crée ou met à jour le visuel. */
export const upsertCategoryGroup = asyncHandler(async (req, res) => {
  const name = String(req.body.name ?? '').trim();
  if (name.length < 2) {
    throw new ApiError(400, 'Le nom de la catégorie est requis');
  }

  const imageUrl = String(req.body.imageUrl ?? '').trim();
  const existing = await CategoryGroup.findOne({ name });
  const description = req.body.description === undefined
    ? existing?.description ?? ''
    : String(req.body.description ?? '').trim();
  if (description.length > 240) throw new ApiError(400, 'La description ne peut pas dépasser 240 caractères');
  const code = String(req.body.code || existing?.code || await nextCategoryCode()).trim().toUpperCase();
  if (code.length < 2 || code.length > 20) throw new ApiError(400, 'Le code doit contenir entre 2 et 20 caractères');
  const duplicate = await CategoryGroup.findOne({ code, _id: { $ne: existing?._id } });
  if (duplicate) throw new ApiError(409, 'Ce code catégorie existe déjà');

  const group = await CategoryGroup.findOneAndUpdate(
    { name },
    { $set: { name, imageUrl, code, description } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );

  if (existing?.imageUrl && existing.imageUrl !== imageUrl) {
    await deleteMediaByUrls([existing.imageUrl]);
  }

  await logAdminAction(req, 'group.image', name, { imageUrl });
  res.json(group);
});

/** PUT /api/admin/category-groups/:id — renomme une catégorie et ses familles. */
export const updateCategoryGroup = asyncHandler(async (req, res) => {
  const group = await CategoryGroup.findById(req.params.id);
  if (!group) throw new ApiError(404, 'Catégorie introuvable');

  const name = String(req.body.name ?? '').trim();
  if (name.length < 2) throw new ApiError(400, 'Le nom de la catégorie est requis');
  const duplicate = await CategoryGroup.findOne({ name, _id: { $ne: group._id } });
  if (duplicate) throw new ApiError(409, 'Cette catégorie existe déjà');
  const code = String(req.body.code || group.code || await nextCategoryCode()).trim().toUpperCase();
  if (code.length < 2 || code.length > 20) throw new ApiError(400, 'Le code doit contenir entre 2 et 20 caractères');
  const duplicateCode = await CategoryGroup.findOne({ code, _id: { $ne: group._id } });
  if (duplicateCode) throw new ApiError(409, 'Ce code catégorie existe déjà');

  const previousName = group.name;
  group.name = name;
  group.code = code;
  if (req.body.imageUrl !== undefined) group.imageUrl = String(req.body.imageUrl ?? '').trim();
  if (req.body.description !== undefined) {
    const description = String(req.body.description ?? '').trim();
    if (description.length > 240) throw new ApiError(400, 'La description ne peut pas dépasser 240 caractères');
    group.description = description;
  }
  await group.save();
  await Category.updateMany({ group: previousName }, { $set: { group: name } });
  await logAdminAction(req, 'category-group.update', name, { previousName });
  res.json(group);
});

/** DELETE /api/admin/category-groups/:id — uniquement si elle est vide. */
export const deleteCategoryGroup = asyncHandler(async (req, res) => {
  const group = await CategoryGroup.findById(req.params.id);
  if (!group) throw new ApiError(404, 'Catégorie introuvable');
  const familyCount = await Category.countDocuments({ group: group.name });
  if (familyCount > 0) {
    throw new ApiError(409, `Cette catégorie contient ${familyCount} famille(s). Réaffectez-les avant suppression.`);
  }
  await group.deleteOne();
  await deleteMediaByUrls([group.imageUrl]);
  await logAdminAction(req, 'category-group.delete', group.name);
  res.json({ deleted: true, id: group._id });
});
