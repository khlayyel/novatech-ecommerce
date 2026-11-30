import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductList from '../components/ProductList';
import BrandStrip from '../components/BrandStrip';
import CategoryBanner from '../components/CategoryBanner';
import { listBrands } from '../api/shop';
import * as productsApi from '../api/products';
import { getErrorMessage } from '../utils/request';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../i18n';
import type { CategoryInfo, Product } from '../types';

/**
 * Accueil : héro + catalogue filtrable.
 * Les filtres sont hiérarchiques : Catégorie → Famille → Sous-famille
 * (une famille n'est sélectionnable qu'après une catégorie).
 */
const HomePage = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [tree, setTree] = useState<CategoryInfo[]>([]);
  const [group, setGroup] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [brand, setBrand] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [brands, setBrands] = useState<string[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('recent');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);

  const { addToCart } = useCart();
  const { showToast } = useToast();
  const { t } = useI18n();

  // Recherche avec anti-rebond (300 ms).
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Arbre des catégories (catégorie → famille → sous-familles).
  useEffect(() => {
    productsApi
      .listCategoryTree()
      .then(setTree)
      .catch(() => undefined);

    listBrands()
      .then((list) => setBrands(list.map((item) => item.name)))
      .catch(() => undefined);
  }, []);

  // Retour page 1 à chaque changement de filtre.
  useEffect(() => {
    setPage(1);
  }, [group, category, subcategory, brand, minPrice, maxPrice, search, sort]);

  // Chargement de la page courante.
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await productsApi.listProducts({
          group: group || undefined,
          category: category || undefined,
          subcategory: subcategory || undefined,
          brand: brand || undefined,
          minPrice: minPrice ? Number(minPrice) : undefined,
          maxPrice: maxPrice ? Number(maxPrice) : undefined,
          search: search || undefined,
          sort,
          page,
          limit: 12
        });
        if (!cancelled) {
          setProducts(data.products);
          setTotal(data.total);
          setPages(data.pages);
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, 'Le catalogue est momentanément indisponible.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [group, category, subcategory, brand, minPrice, maxPrice, search, sort, page]);

  const groups = useMemo(
    () => [...new Set(tree.map((item) => item.group || '').filter(Boolean))].sort(),
    [tree]
  );

  const families = useMemo(() => {
    if (!group) return [];
    return tree.filter((item) => (item.group || '') === group);
  }, [tree, group]);

  const subcategories = useMemo(() => {
    const family = tree.find((item) => item.name === category);
    return family?.subcategories ?? [];
  }, [tree, category]);

  const banners = useMemo(() => {
    const family = tree.find((item) => item.name === category);
    return (family?.bannerUrls ?? []).filter(Boolean);
  }, [tree, category]);

  const resetFilters = () => {
    setGroup('');
    setCategory('');
    setSubcategory('');
    setBrand('');
    setMinPrice('');
    setMaxPrice('');
    setSearchInput('');
    setSearch('');
    setSort('recent');
  };

  const pageNumbers = useMemo(() => {
    const start = Math.max(1, Math.min(page - 2, pages - 4));
    const end = Math.min(pages, start + 4);
    const list: number[] = [];
    for (let index = start; index <= end; index += 1) list.push(index);
    return list;
  }, [page, pages]);

  const handleAdd = async (product: Product) => {
    setAddingId(product._id);
    try {
      await addToCart(product._id);
      showToast(`${product.name} ajouté au panier.`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Impossible d\'ajouter au panier.'), 'error');
    } finally {
      setAddingId(null);
    }
  };

  return (
    <>
      <BrandStrip />

      <nav className="category-nav" aria-label="Catégories de la boutique">
        <div className="container category-nav__inner">
          <button
            type="button"
            className={`category-nav__link${group === '' ? ' is-active' : ''}`}
            onClick={() => {
              setGroup('');
              setCategory('');
              setSubcategory('');
            }}
          >
            Toutes
          </button>
          {groups.map((name) => (
            <button
              key={name}
              type="button"
              className={`category-nav__link${group === name ? ' is-active' : ''}`}
              onClick={() => {
                setGroup(name);
                setCategory('');
                setSubcategory('');
              }}
            >
              {name}
            </button>
          ))}
        </div>

        {families.length > 0 && (
          <div className="container category-nav__sub">
            {families.map((family) => (
              <button
                key={family._id}
                type="button"
                className={`category-nav__sublink${category === family.name ? ' is-active' : ''}`}
                onClick={() => {
                  setCategory(family.name);
                  setSubcategory('');
                }}
              >
                {family.name}
              </button>
            ))}
          </div>
        )}
      </nav>

      <section className="hero">
        <div className="container hero__inner">
          <span className="hero__badge">{t('home.badge')}</span>
          <h1 className="hero__title">
            {t('home.titleStart')} <span className="gradient-text">{t('home.titleHighlight')}</span>
          </h1>
          <p className="hero__subtitle">{t('home.subtitle')}</p>
          <div className="hero__cta">
            <a href="#catalogue" className="button button--primary button--lg">
              {t('home.discover')}
            </a>
            <Link to="/cart" className="button button--outline button--lg">
              {t('home.viewCart')}
            </Link>
          </div>
          <ul className="hero__trust">
            <li>{t('home.trustStripe')}</li>
            <li>{t('home.trustTracking')}</li>
            <li>{t('home.trustGuest')}</li>
          </ul>
        </div>
      </section>

      <section id="catalogue" className="catalog container">
        <header className="section-head">
          <h2 className="section-head__title">{t('home.catalogTitle')}</h2>
          <p className="section-head__subtitle">
            {t('home.catalogSubtitle', { count: total })}
          </p>
        </header>

        <nav className="catalog__breadcrumb" aria-label="Fil d'Ariane">
          <span>Accueil</span>
          {group && <><span aria-hidden="true"> / </span><span>{group}</span></>}
          {category && <><span aria-hidden="true"> / </span><span>{category}</span></>}
          {subcategory && <><span aria-hidden="true"> / </span><strong>{subcategory}</strong></>}
        </nav>

        <div className="catalog__layout">
          <aside className="catalog__aside card" aria-label={t('home.filters')}>
            <h3 className="catalog__aside-title">{t('home.filters')}</h3>
            <div className="catalog__filters">
            <label className="field">
              <span>{t('home.category')}</span>
              <select
                className="input input--select"
                value={group}
                onChange={(event) => {
                  setGroup(event.target.value);
                  setCategory('');
                  setSubcategory('');
                }}
              >
                <option value="">{t('home.allCategories')}</option>
                {groups.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>{t('home.family')}</span>
              <select
                className="input input--select"
                value={category}
                disabled={!group || families.length === 0}
                onChange={(event) => {
                  setCategory(event.target.value);
                  setSubcategory('');
                }}
              >
                <option value="">{t('home.allFamilies')}</option>
                {families.map((family) => (
                  <option key={family._id} value={family.name}>{family.name}</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>{t('home.subfamily')}</span>
              <select
                className="input input--select"
                value={subcategory}
                disabled={!category || subcategories.length === 0}
                onChange={(event) => setSubcategory(event.target.value)}
              >
                <option value="">{t('home.allSubfamilies')}</option>
                {subcategories.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </label>
            </div>

            <label className="field">
              <span>Marque</span>
              <select
                className="input input--select"
                value={brand}
                onChange={(event) => setBrand(event.target.value)}
              >
                <option value="">Toutes les marques</option>
                {brands.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </label>

            <div className="field">
              <span>Prix (€)</span>
              <div className="price-range">
                <input
                  className="input"
                  type="number"
                  min="0"
                  placeholder="Min"
                  aria-label="Prix minimum"
                  value={minPrice}
                  onChange={(event) => setMinPrice(event.target.value)}
                />
                <input
                  className="input"
                  type="number"
                  min="0"
                  placeholder="Max"
                  aria-label="Prix maximum"
                  value={maxPrice}
                  onChange={(event) => setMaxPrice(event.target.value)}
                />
              </div>
            </div>

            <label className="field">
              <span>{t('home.search')}</span>
              <input
                type="search"
                className="input"
                placeholder={t('home.search')}
                aria-label={t('home.search')}
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
            </label>

            <label className="field">
              <span>{t('home.sort')}</span>
              <select
                className="input input--select"
                aria-label={t('home.sort')}
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              >
                <option value="recent">{t('home.sortRecent')}</option>
                <option value="price-asc">{t('home.sortPriceAsc')}</option>
                <option value="price-desc">{t('home.sortPriceDesc')}</option>
              </select>
            </label>

            <button type="button" className="button button--ghost button--sm button--full" onClick={resetFilters}>
              {t('home.reset')}
            </button>
          </aside>

          <div className="catalog__results">
            <div className="catalog__results-bar">
              <p className="muted small">
                Affichage {products.length === 0 ? 0 : (page - 1) * 12 + 1}–{Math.min(page * 12, total)} de {total} article(s)
              </p>

              <div className="view-toggle" role="group" aria-label="Affichage des produits">
                <button
                  type="button"
                  className={`view-toggle__btn${view === 'grid' ? ' is-active' : ''}`}
                  aria-pressed={view === 'grid'}
                  aria-label="Affichage en grille"
                  title="Affichage en grille"
                  onClick={() => setView('grid')}
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="3" y="3" width="7" height="7" rx="1.2" />
                    <rect x="14" y="3" width="7" height="7" rx="1.2" />
                    <rect x="3" y="14" width="7" height="7" rx="1.2" />
                    <rect x="14" y="14" width="7" height="7" rx="1.2" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={`view-toggle__btn${view === 'list' ? ' is-active' : ''}`}
                  aria-pressed={view === 'list'}
                  aria-label="Affichage en liste détaillée"
                  title="Affichage en liste détaillée"
                  onClick={() => setView('list')}
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                    <path d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </button>
              </div>
            </div>

            <CategoryBanner images={banners} />

        <ProductList
          products={products}
          loading={loading}
          error={error}
          addingId={addingId}
          onAdd={handleAdd}
          onRetry={() => setSearch((current) => current)}
          view={view}
        />

        {pages > 1 && (
          <nav className="catalog__pagination" aria-label="Pagination">
            <button
              type="button"
              className="pagination__btn"
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              aria-label="Page précédente"
            >
              ‹
            </button>

            {pageNumbers[0] > 1 && (
              <>
                <button type="button" className="pagination__btn" onClick={() => setPage(1)}>1</button>
                {pageNumbers[0] > 2 && <span className="pagination__ellipsis" aria-hidden="true">…</span>}
              </>
            )}

            {pageNumbers.map((number) => (
              <button
                key={number}
                type="button"
                className={`pagination__btn${number === page ? ' pagination__btn--active' : ''}`}
                onClick={() => setPage(number)}
                aria-current={number === page ? 'page' : undefined}
              >
                {number}
              </button>
            ))}

            {pageNumbers[pageNumbers.length - 1] < pages && (
              <>
                {pageNumbers[pageNumbers.length - 1] < pages - 1 && (
                  <span className="pagination__ellipsis" aria-hidden="true">…</span>
                )}
                <button type="button" className="pagination__btn" onClick={() => setPage(pages)}>{pages}</button>
              </>
            )}

            <button
              type="button"
              className="pagination__btn"
              onClick={() => setPage(Math.min(pages, page + 1))}
              disabled={page === pages}
              aria-label="Page suivante"
            >
              ›
            </button>
          </nav>
        )}
          </div>
        </div>
      </section>
    </>
  );
};

export default HomePage;
