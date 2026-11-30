import { Link } from 'react-router-dom';
import ProductCard from './ProductCard';
import EmptyState from './EmptyState';
import { formatPrice } from '../utils/format';
import { imageSrc } from '../utils/image';
import type { Product } from '../types';

interface ProductListProps {
  products: Product[];
  loading: boolean;
  error: string | null;
  addingId?: string | null;
  onAdd: (product: Product) => void;
  onRetry: () => void;
  view?: 'grid' | 'list';
}

/** Catalogue : squelettes, erreur, vide, puis grille ou liste détaillée. */
const ProductList = ({
  products,
  loading,
  error,
  addingId,
  onAdd,
  onRetry,
  view = 'grid'
}: ProductListProps) => {
  if (loading) {
    return (
      <div className="product-grid" aria-busy="true" aria-label="Chargement du catalogue">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="skeleton-card">
            <div className="skeleton skeleton__media" />
            <div className="skeleton skeleton__line" />
            <div className="skeleton skeleton__line skeleton__line--short" />
            <div className="skeleton skeleton__button" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        title="Impossible de charger le catalogue"
        message={error}
        icon="⚠️"
        action={
          <button type="button" className="button button--primary" onClick={onRetry}>
            Réessayer
          </button>
        }
      />
    );
  }

  if (products.length === 0) {
    return (
      <EmptyState
        title="Aucun produit ne correspond"
        message="Essayez de modifier votre recherche ou de choisir une autre catégorie."
        icon="🔍"
      />
    );
  }

  if (view === 'list') {
    return (
      <div className="product-list">
        {products.map((product) => {
          const soldOut = product.stock <= 0;
          const lowStock = !soldOut && product.stock <= 5;
          const adding = addingId === product._id;

          return (
            <article key={product._id} className="product-row">
              <Link to={`/products/${product._id}`} className="product-row__media" tabIndex={-1} aria-hidden="true">
                <img src={imageSrc(product.imageUrl)} alt="" loading="lazy" />
              </Link>

              <div className="product-row__body">
                <span className="product-row__meta">
                  {product.brand ? `${product.brand} · ` : ''}{product.category}
                </span>
                <h3 className="product-row__name">
                  <Link to={`/products/${product._id}`}>{product.name}</Link>
                </h3>
                <p className="product-row__description">{product.description}</p>
              </div>

              <div className="product-row__buy">
                <strong className="product-row__price">{formatPrice(product.price)}</strong>
                <span className={`stock-hint ${soldOut ? 'stock-hint--out' : lowStock ? 'stock-hint--low' : ''}`}>
                  {soldOut ? 'Épuisé' : lowStock ? `Plus que ${product.stock} en stock` : 'En stock'}
                </span>
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => onAdd(product)}
                  disabled={soldOut || adding}
                >
                  {soldOut ? 'Indisponible' : adding ? 'Ajout…' : 'Ajouter au panier'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <div className="product-grid">
      {products.map((product) => (
        <ProductCard key={product._id} product={product} onAdd={onAdd} adding={addingId === product._id} />
      ))}
    </div>
  );
};

export default ProductList;
