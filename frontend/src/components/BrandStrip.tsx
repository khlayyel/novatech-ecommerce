import { useEffect, useState } from 'react';
import { listBrands } from '../api/shop';
import { imageSrc } from '../utils/image';
import type { Brand } from '../types';

/** Bandeau de marques affiché en haut de la vitrine. */
const BrandStrip = () => {
  const [brands, setBrands] = useState<Brand[]>([]);

  useEffect(() => {
    listBrands()
      .then(setBrands)
      .catch(() => undefined);
  }, []);

  if (brands.length === 0) return null;

  return (
    <section className="brand-strip" aria-label="Nos marques">
      <div className="container brand-strip__inner">
        <span className="brand-strip__title">Nos marques</span>
        <ul className="brand-strip__list">
          {brands.map((brand) => (
            <li key={brand._id}>
              <a
                href={brand.website || '#catalogue'}
                target={brand.website ? '_blank' : undefined}
                rel={brand.website ? 'noreferrer' : undefined}
                title={brand.name}
              >
                {brand.logoUrl ? (
                  <img src={imageSrc(brand.logoUrl)} alt={brand.name} />
                ) : (
                  <span>{brand.name}</span>
                )}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default BrandStrip;
