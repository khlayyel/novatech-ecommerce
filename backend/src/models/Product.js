import mongoose from 'mongoose';

/**
 * Produit vendu par la boutique (matériel informatique).
 * Le prix est stocké en euros (Number) et converti en centimes pour Stripe.
 */
const productSchema = new mongoose.Schema(
  {
    reference: { type: String, trim: true, uppercase: true, unique: true, sparse: true },
    name: {
      type: String,
      required: [true, 'Le nom du produit est requis'],
      trim: true,
      maxlength: [120, 'Le nom ne peut pas dépasser 120 caractères']
    },
    description: {
      type: String,
      required: [true, 'La description est requise'],
      trim: true,
      maxlength: [2000, 'La description ne peut pas dépasser 2000 caractères']
    },
    price: {
      type: Number,
      required: [true, 'Le prix est requis'],
      min: [0.01, 'Le prix doit être supérieur à zéro']
    },
    category: {
      type: String,
      required: [true, 'La catégorie est requise'],
      trim: true,
      maxlength: [60, 'La catégorie ne peut pas dépasser 60 caractères']
    },
    brand: {
      type: String,
      trim: true,
      maxlength: [80, 'La marque ne peut pas dépasser 80 caractères'],
      default: ''
    },
    subcategory: {
      type: String,
      trim: true,
      maxlength: [60, 'La sous-catégorie ne peut pas dépasser 60 caractères'],
      default: ''
    },
    stock: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Le stock ne peut pas être négatif'],
      validate: {
        validator: Number.isInteger,
        message: 'Le stock doit être un nombre entier'
      }
    },
    imageUrl: { type: String, trim: true, default: '' },
    imageUrls: {
      type: [String],
      default: [],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 5,
        message: '5 images maximum par produit'
      }
    }
  },
  { timestamps: true }
);

// Index pour le filtrage par catégorie et le tri par nouveauté.
productSchema.index({ category: 1, subcategory: 1, createdAt: -1 });

export default mongoose.model('Product', productSchema);
