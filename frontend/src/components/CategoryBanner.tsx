import { useEffect, useState } from 'react';
import { imageSrc } from '../utils/image';

interface CategoryBannerProps {
  images: string[];
  alt?: string;
}

/**
 * Bannière de catégorie multi-images : passage automatique, fondu et points
 * de navigation. Affichée en haut des résultats quand une famille est choisie.
 */
const CategoryBanner = ({ images, alt = 'Bannière de catégorie' }: CategoryBannerProps) => {
  const [index, setIndex] = useState(0);
  const slides = images.filter(Boolean);
  const signature = images.join('|');

  useEffect(() => {
    setIndex(0);
  }, [signature]);

  useEffect(() => {
    if (slides.length <= 1) return;

    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, 5000);

    return () => window.clearInterval(timer);
  }, [slides.length]);

  if (slides.length === 0) return null;

  return (
    <div className="category-banner" role="region" aria-label={alt}>
      {slides.map((url, position) => (
        <img
          key={`${url}-${position}`}
          src={imageSrc(url)}
          alt=""
          className={`category-banner__slide${position === index ? ' is-active' : ''}`}
          aria-hidden={position !== index}
        />
      ))}

      {slides.length > 1 && (
        <div className="category-banner__dots" role="tablist" aria-label="Images de la bannière">
          {slides.map((url, position) => (
            <button
              key={`${url}-dot-${position}`}
              type="button"
              role="tab"
              aria-selected={position === index}
              aria-label={`Image ${position + 1}`}
              className={`category-banner__dot${position === index ? ' is-active' : ''}`}
              onClick={() => setIndex(position)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default CategoryBanner;
