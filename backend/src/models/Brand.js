import mongoose from 'mongoose';

/** Marque affichée dans le footer et associée aux produits. */
const brandSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Le nom de la marque est requis'],
      unique: true,
      trim: true,
      maxlength: 80
    },
    logoUrl: { type: String, trim: true, default: '' },
    website: { type: String, trim: true, maxlength: 200, default: '' }
  },
  { timestamps: true }
);

export default mongoose.model('Brand', brandSchema);
