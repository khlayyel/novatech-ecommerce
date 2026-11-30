import mongoose from 'mongoose';

/** Réglages de la boutique (document unique, clé « main »). */
const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'main' },
    appName: { type: String, trim: true, maxlength: 60, default: 'NovaTech' },
    email: { type: String, trim: true, maxlength: 120, default: 'contact@novatech.fr' },
    phone: { type: String, trim: true, maxlength: 40, default: '+216 31 31 00 00' },
    fax: { type: String, trim: true, maxlength: 40, default: '' },
    address: { type: String, trim: true, maxlength: 240, default: '' },
    hoursOpen: { type: String, trim: true, maxlength: 10, default: '09:00' },
    hoursClose: { type: String, trim: true, maxlength: 10, default: '18:00' },
    social: {
      type: Object,
      default: {
        facebook: '',
        instagram: '',
        twitter: '',
        youtube: '',
        linkedin: '',
        tiktok: ''
      }
    }
  },
  { timestamps: true }
);

export default mongoose.model('Settings', settingsSchema);
