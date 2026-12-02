import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import {
  getAdminStats,
  getAdminAnalytics,
  listAdminOrders,
  updateOrderStatus,
  listAdminUsers,
  updateUserRole,
  listAuditLogs
} from '../controllers/admin.controller.js';
import {
  createProduct,
  updateProduct,
  deleteProduct
} from '../controllers/product.controller.js';
import {
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
  createSubcategory,
  updateSubcategory,
  deleteSubcategory
} from '../controllers/category.controller.js';
import {
  exportOrdersCsv,
  exportProductsCsv,
  exportUsersCsv
} from '../controllers/export.controller.js';
import { uploadImage, deleteMedia } from '../controllers/media.controller.js';
import { upsertCategoryGroup, updateCategoryGroup, deleteCategoryGroup } from '../controllers/category-group.controller.js';
import { updateSettings } from '../controllers/settings.controller.js';
import { createBrand, updateBrand, deleteBrand } from '../controllers/brand.controller.js';

const router = Router();

// Toutes les routes d'administration exigent un jeton valide + le rôle admin.
router.use(requireAdmin);

router.get('/stats', getAdminStats);
router.get('/analytics', getAdminAnalytics);

router.get('/orders', listAdminOrders);
router.patch('/orders/:id/status', updateOrderStatus);

router.post('/products', createProduct);
router.put('/products/:id', updateProduct);
router.delete('/products/:id', deleteProduct);

router.get('/categories', listCategories);
router.get('/categories/:id', getCategoryById);
router.post('/categories', createCategory);
router.put('/categories/:id', updateCategory);
router.delete('/categories/:id', deleteCategory);
router.post('/categories/:id/subcategories', createSubcategory);
router.put('/categories/:id/subcategories/:name', updateSubcategory);
router.delete('/categories/:id/subcategories/:name', deleteSubcategory);

router.get('/users', listAdminUsers);
router.patch('/users/:id/role', updateUserRole);

router.get('/audit', listAuditLogs);

router.get('/export/orders.csv', exportOrdersCsv);
router.get('/export/products.csv', exportProductsCsv);
router.get('/export/users.csv', exportUsersCsv);

router.post('/uploads', uploadImage);
router.delete('/uploads', deleteMedia);
router.put('/category-groups', upsertCategoryGroup);
router.put('/category-groups/:id', updateCategoryGroup);
router.delete('/category-groups/:id', deleteCategoryGroup);
router.put('/settings', updateSettings);
router.post('/brands', createBrand);
router.put('/brands/:id', updateBrand);
router.delete('/brands/:id', deleteBrand);

export default router;
