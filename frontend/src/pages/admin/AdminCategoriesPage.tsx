import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Panel from '../../components/ui/Panel';
import IconButton from '../../components/ui/IconButton';
import Spinner from '../../components/Spinner';
import { deleteCategory, listCategories } from '../../api/admin';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../utils/request';
import { imageSrc } from '../../utils/image';
import type { CategoryInfo } from '../../types';

/** Familles et sous-familles : tableau triable/paginé, création et édition en pages dédiées. */
const AdminCategoriesPage = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<CategoryInfo[]>([]);
  const [groupFilter, setGroupFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listCategories();
      setCategories(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Impossible de charger les catégories.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const groups = useMemo(
    () => [...new Set(categories.map((category) => category.group || '').filter(Boolean))].sort(),
    [categories]
  );

  const filtered = useMemo(() => {
    return categories.filter((category) => {
      if (groupFilter && (category.group || '') !== groupFilter) return false;
      return true;
    });
  }, [categories, groupFilter]);

  /** Regroupement : catégorie → familles → sous-familles. */
  const tree = useMemo(() => {
    const byGroup = new Map<string, CategoryInfo[]>();
    for (const category of filtered) {
      const group = category.group || 'Sans catégorie';
      if (!byGroup.has(group)) byGroup.set(group, []);
      const list = byGroup.get(group);
      if (list) list.push(category);
    }
    return [...byGroup.entries()]
      .sort(([left], [right]) => left.localeCompare(right, 'fr'))
      .map(([group, families]) => ({ group, families }));
  }, [filtered]);

  const handleDelete = async (category: CategoryInfo) => {
    const confirmed = window.confirm(`Supprimer la famille « ${category.name} » ?`);
    if (!confirmed) return;

    setDeletingId(category._id);
    try {
      await deleteCategory(category._id);
      showToast(`Famille « ${category.name} » supprimée.`, 'success');
      await load();
    } catch (err) {
      showToast(getErrorMessage(err, 'Suppression impossible.'), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const columns = null;
  void columns;
  void columns;

  if (loading && categories.length === 0) {
    return (
      <div className="page-center">
        <Spinner label="Chargement des catégories…" />
      </div>
    );
  }

  if (error) {
    return (
      <Panel title="Catégories indisponibles" storageKey="categories-error">
        <p className="muted">{error}</p>
        <button type="button" className="button button--primary" onClick={load}>
          Réessayer
        </button>
      </Panel>
    );
  }

  return (
    <div className="admin-panel">
      <Panel
        title="Filtres"
        subtitle="Filtrer par catégorie de niveau 1"
        storageKey="categories-filters"
        actions={<span className="muted small">{filtered.length} / {categories.length} famille(s)</span>}
      >
        <div className="filter-grid">
          <label className="field">
            <span>Catégorie</span>
            <select
              className="input input--select"
              value={groupFilter}
              onChange={(event) => setGroupFilter(event.target.value)}
            >
              <option value="">Toutes les catégories</option>
              {groups.map((group) => (
                <option key={group} value={group}>{group}</option>
              ))}
            </select>
          </label>
        </div>
      </Panel>

      <Panel
        title="Familles et sous-familles"
        subtitle="Renommer une famille met à jour les produits associés"
        storageKey="categories-table"
        collapsible={false}
        bodyClassName="panel__body--flush"
        actions={
          <button
            type="button"
            className="button button--primary button--sm"
            onClick={() => navigate('/admin/categories/new')}
          >
            + Nouvelle famille
          </button>
        }
      >
        {tree.length === 0 ? (
          <p className="muted data-table__empty">Aucune famille ne correspond à cette recherche.</p>
        ) : (
          <div className="table-wrapper">
            <table className="admin-table category-tree">
              <thead>
                <tr>
                  <th>Famille</th>
                  <th>Sous-famille</th>
                  <th>Image</th>
                  <th className="is-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tree.map(({ group, families }) => (
                  <Fragment key={group}>
                    <tr className="category-tree__group">
                      <td colSpan={4}>{group}</td>
                    </tr>

                    {families.map((family) => {
                      const subs = family.subcategories.length > 0 ? family.subcategories : [null];
                      return subs.map((sub, index) => (
                        <tr key={`${family._id}-${sub ?? 'none'}`} className="category-tree__row">
                          {index === 0 && (
                            <td rowSpan={subs.length}>
                              <div className="admin-user__cell">
                                {family.imageUrl && (
                                  <img className="category-thumb" src={imageSrc(family.imageUrl)} alt="" />
                                )}
                                <strong>{family.name}</strong>
                              </div>
                            </td>
                          )}

                          <td>
                            {sub ? (
                              <div className="admin-user__cell">
                                {family.subcategoryImages?.[sub] && (
                                  <img className="chip__thumb" src={imageSrc(family.subcategoryImages[sub])} alt="" />
                                )}
                                <span>{sub}</span>
                              </div>
                            ) : (
                              <span className="muted small">—</span>
                            )}
                          </td>

                          {index === 0 && (
                            <td rowSpan={subs.length}>
                              {family.imageUrl ? (
                                <img className="brand-logo" src={imageSrc(family.imageUrl)} alt={family.name} />
                              ) : (
                                <span className="muted small">—</span>
                              )}
                            </td>
                          )}

                          {index === 0 && (
                            <td rowSpan={subs.length} className="is-right">
                              <div className="admin-row-actions">
                                <IconButton
                                  icon="edit"
                                  label={`Modifier ${family.name}`}
                                  onClick={() => navigate(`/admin/categories/${family._id}/edit`)}
                                />
                                <IconButton
                                  icon="delete"
                                  tone="danger"
                                  label={`Supprimer ${family.name}`}
                                  onClick={() => handleDelete(family)}
                                  disabled={deletingId === family._id}
                                />
                              </div>
                            </td>
                          )}
                        </tr>
                      ));
                    })}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
};

export default AdminCategoriesPage;
