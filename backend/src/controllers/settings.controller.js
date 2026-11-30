import Settings from '../models/Settings.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/error.js';
import { logAdminAction } from '../services/audit.service.js';

const DEFAULTS = {
  appName: 'NovaTech',
  email: 'contact@novatech.fr',
  phone: '+216 31 31 00 00',
  fax: '',
  address: '',
  hoursOpen: '09:00',
  hoursClose: '18:00',
  social: {
    facebook: '',
    instagram: '',
    twitter: '',
    youtube: '',
    linkedin: '',
    tiktok: ''
  }
};

const TEXT_FIELDS = ['appName', 'email', 'phone', 'fax', 'address', 'hoursOpen', 'hoursClose'];
const SOCIAL_KEYS = Object.keys(DEFAULTS.social);

const normalize = (doc) => {
  const source = doc ?? {};
  return {
    ...DEFAULTS,
    ...Object.fromEntries(TEXT_FIELDS.map((field) => [field, source[field] ?? DEFAULTS[field]])),
    social: { ...DEFAULTS.social, ...(source.social || {}) }
  };
};

/** GET /api/settings — réglages publics de la boutique. */
export const getSettings = asyncHandler(async (_req, res) => {
  const doc = await Settings.findOne({ key: 'main' }).lean();
  res.json(normalize(doc));
});

/** PUT /api/admin/settings — mise à jour des réglages. */
export const updateSettings = asyncHandler(async (req, res) => {
  const body = req.body ?? {};
  const data = {};

  for (const field of TEXT_FIELDS) {
    if (body[field] !== undefined) {
      data[field] = String(body[field]).trim().slice(0, 240);
    }
  }

  if (data.appName !== undefined && data.appName.length < 2) {
    throw new ApiError(400, "Le nom de l'application est requis (2 caractères minimum)");
  }

  if (body.social && typeof body.social === 'object' && !Array.isArray(body.social)) {
    const current = await Settings.findOne({ key: 'main' }).lean();
    const social = { ...(current?.social || {}) };
    for (const key of SOCIAL_KEYS) {
      if (body.social[key] !== undefined) {
        social[key] = String(body.social[key]).trim().slice(0, 240);
      }
    }
    data.social = social;
  }

  const doc = await Settings.findOneAndUpdate(
    { key: 'main' },
    { $set: data, $setOnInsert: { key: 'main' } },
    { new: true, upsert: true, runValidators: true }
  );

  await logAdminAction(req, 'settings.update', 'main', { fields: Object.keys(data) });

  res.json(normalize(doc.toObject ? doc.toObject() : doc));
});
