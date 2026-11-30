import { render, screen } from '@testing-library/react';
import AutoTranslate from '../components/i18n/AutoTranslate';
import { I18nProvider } from '../i18n';

beforeEach(() => {
  window.localStorage.clear();
});

const renderWithLocale = (locale: string) => {
  window.localStorage.setItem('novatech.locale', locale);

  return render(
    <I18nProvider>
      <AutoTranslate />
      <div>
        <button type="button">Tableau de bord</button>
        <span>Produits</span>
        <input placeholder="Recherche" />
      </div>
    </I18nProvider>
  );
};

describe('AutoTranslate', () => {
  it('traduit les libellés hérités en anglais', async () => {
    renderWithLocale('en');

    expect(await screen.findByRole('button', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('Products')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Search')).toBeInTheDocument();
  });

  it('traduit les libellés hérités en arabe', async () => {
    renderWithLocale('ar');

    expect(await screen.findByRole('button', { name: 'لوحة التحكم' })).toBeInTheDocument();
    expect(screen.getByText('المنتجات')).toBeInTheDocument();
    expect(document.documentElement.dir).toBe('rtl');
  });

  it('ne modifie rien en français', () => {
    renderWithLocale('fr');

    expect(screen.getByRole('button', { name: 'Tableau de bord' })).toBeInTheDocument();
    expect(screen.getByText('Produits')).toBeInTheDocument();
  });
});
