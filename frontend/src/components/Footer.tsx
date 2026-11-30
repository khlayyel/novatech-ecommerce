import { useEffect, useState } from 'react';
import Logo from './Logo';
import { useI18n } from '../i18n';
import { useSettings } from '../context/SettingsContext';
import { listBrands } from '../api/shop';
import { imageSrc } from '../utils/image';
import type { Brand } from '../types';

const SOCIALS: { key: string; label: string; path: string }[] = [
  { key: 'facebook', label: 'Facebook', path: 'M14 9h3V5h-3a4 4 0 0 0-4 4v3H7v4h3v8h4v-8h3l1-4h-4V9z' },
  { key: 'instagram', label: 'Instagram', path: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zm5 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm6-1.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2z' },
  { key: 'twitter', label: 'X', path: 'M4 4l7 8.5L4.5 20H7l5-5.7L16.5 20H20l-7.3-9L19.5 4H17l-4.6 5.3L8 4z' },
  { key: 'youtube', label: 'YouTube', path: 'M22 12s0-3-.4-4.4a2.5 2.5 0 0 0-1.8-1.8C18.4 5.4 12 5.4 12 5.4s-6.4 0-7.8.4A2.5 2.5 0 0 0 2.4 7.6C2 9 2 12 2 12s0 3 .4 4.4a2.5 2.5 0 0 0 1.8 1.8c1.4.4 7.8.4 7.8.4s6.4 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8C22 15 22 12 22 12zM10 15V9l5 3z' },
  { key: 'linkedin', label: 'LinkedIn', path: 'M5 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM3 9h4v12H3zm7 0h4v1.6c.6-1 1.8-1.8 3.4-1.8 3 0 4.6 1.8 4.6 5.2V21h-4v-6.4c0-1.7-.6-2.6-1.9-2.6-1.5 0-2.1 1-2.1 2.6V21h-4z' },
  { key: 'tiktok', label: 'TikTok', path: 'M16 3c.3 2.2 1.6 3.7 3.8 4v3c-1.5 0-2.8-.5-3.8-1.3V16a5.5 5.5 0 1 1-5.5-5.5c.3 0 .6 0 .9.1v3.2a2.5 2.5 0 1 0 1.6 2.3V3z' }
];

/** Pied de page : marque, liens, contact, horaires, réseaux sociaux et marques. */
const Footer = () => {
  const { t } = useI18n();
  const { settings } = useSettings();
  const [brands, setBrands] = useState<Brand[]>([]);

  useEffect(() => {
    listBrands()
      .then(setBrands)
      .catch(() => undefined);
  }, []);

  const socials = SOCIALS.filter((social) => Boolean(settings.social?.[social.key]));

  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div>
          <Logo />
          <p className="footer__tagline">{t('footer.tagline')}</p>
          <p className="footer__badge">🔒 {t('footer.secure')}</p>

          {socials.length > 0 && (
            <ul className="footer__socials" aria-label="Réseaux sociaux">
              {socials.map((social) => (
                <li key={social.key}>
                  <a
                    href={settings.social[social.key]}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={social.label}
                    title={social.label}
                  >
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                      <path d={social.path} />
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="footer__title">{t('footer.shop')}</h3>
          <ul className="footer__list">
            <li><a href="/#catalogue">{t('nav.catalog')}</a></li>
            <li><a href="/cart">{t('footer.cart')}</a></li>
            <li><a href="/orders">{t('footer.tracking')}</a></li>
          </ul>
        </div>

        <div>
          <h3 className="footer__title">{t('footer.help')}</h3>
          <ul className="footer__list">
            <li><a href="/#catalogue">{t('footer.delivery')}</a></li>
            <li><a href="/orders">{t('footer.returns')}</a></li>
            <li><a href={`mailto:${settings.email}`}>{t('footer.contact')}</a></li>
          </ul>
        </div>

        <div>
          <h3 className="footer__title">{t('footer.contact')}</h3>
          <ul className="footer__list footer__contact">
            {settings.address && <li>{settings.address}</li>}
            {settings.phone && <li><a href={`tel:${settings.phone.replace(/\s/g, '')}`}>{settings.phone}</a></li>}
            {settings.fax && <li>Fax : {settings.fax}</li>}
            <li><a href={`mailto:${settings.email}`}>{settings.email}</a></li>
            <li className="footer__hours">
              🕒 {settings.hoursOpen} – {settings.hoursClose}
            </li>
          </ul>
        </div>
      </div>

      {brands.length > 0 && (
        <div className="container footer__brands" aria-label="Nos marques">
          {brands.map((brand) => (
            <a
              key={brand._id}
              href={brand.website || '#catalogue'}
              target={brand.website ? '_blank' : undefined}
              rel={brand.website ? 'noreferrer' : undefined}
              className="footer__brand"
              title={brand.name}
            >
              {brand.logoUrl ? (
                <img src={imageSrc(brand.logoUrl)} alt={brand.name} />
              ) : (
                <span>{brand.name}</span>
              )}
            </a>
          ))}
        </div>
      )}

      <div className="footer__bottom">
        <div className="container">
          <p>© {new Date().getFullYear()} {settings.appName} — {t('footer.rights')}</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
