import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import Panel from '../../components/ui/Panel';
import DataTable from '../../components/ui/DataTable';
import type { Column } from '../../components/ui/DataTable';
import ImageDropzone from '../../components/ui/ImageDropzone';
import IconButton from '../../components/ui/IconButton';
import Spinner from '../../components/Spinner';
import { listBrands } from '../../api/shop';
import { createBrand, deleteBrand, updateBrand } from '../../api/admin';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../utils/request';
import { imageSrc } from '../../utils/image';
import type { Brand } from '../../types';

/** Gestion des marques : CRUD + logo par glisser-déposer. */
const AdminBrandsPage = () => {
  const { showToast } = useToast();

  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [logo, setLogo] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setBrands(await listBrands());
    } catch (err) {
      setError(getErrorMessage(err, 'Impossible de charger les marques.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setWebsite('');
    setLogo('');
    setFormOpen(true);
  };

  const openEdit = (brand: Brand) => {
    setEditing(brand);
    setName(brand.name);
    setWebsite(brand.website);
    setLogo(brand.logoUrl);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      showToast('Le nom de la marque est requis.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = { name: name.trim(), website: website.trim(), logoUrl: logo };
      if (editing) {
        await updateBrand(editing._id, payload);
        showToast(`Marque « ${payload.name} » mise à jour.`, 'success');
      } else {
        await createBrand(payload);
        showToast(`Marque « ${payload.name} » ajoutée.`, 'success');
      }
      closeForm();
      await load();
    } catch (err) {
      showToast(getErrorMessage(err, 'Enregistrement impossible.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (brand: Brand) => {
    if (!window.confirm(`Supprimer la marque « ${brand.name} » ?`)) return;

    setDeletingId(brand._id);
    try {
      await deleteBrand(brand._id);
      showToast(`Marque « ${brand.name} » supprimée.`, 'success');
      await load();
    } catch (err) {
      showToast(getErrorMessage(err, 'Suppression impossible.'), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const columns: Column<Brand>[] = useMemo(
    () => [
      {
        key: 'logo',
        label: 'Logo',
        sortable: false,
        render: (brand) =>
          brand.logoUrl ? (
            <img className="brand-logo" src={imageSrc(brand.logoUrl)} alt={brand.name} />
          ) : (
            <span className="muted small">—</span>
          )
      },
      {
        key: 'name',
        label: 'Marque',
        sortValue: (brand) => brand.name,
        render: (brand) => <strong>{brand.name}</strong>
      },
      {
        key: 'website',
        label: 'Site web',
        sortValue: (brand) => brand.website,
        render: (brand) =>
          brand.website ? (
            <a href={brand.website} target="_blank" rel="noreferrer">{brand.website}</a>
          ) : (
            <span className="muted small">—</span>
          )
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'right',
        sortable: false,
        render: (brand) => (
          <div className="admin-row-actions">
            <IconButton icon="edit" label={`Modifier ${brand.name}`} onClick={() => openEdit(brand)} />
            <IconButton
              icon="delete"
              tone="danger"
              label={`Supprimer ${brand.name}`}
              onClick={() => handleDelete(brand)}
              disabled={deletingId === brand._id}
            />
          </div>
        )
      }
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deletingId]
  );

  if (loading && brands.length === 0) {
    return (
      <div className="page-center">
        <Spinner label="Chargement des marques…" />
      </div>
    );
  }

  if (error) {
    return (
      <Panel title="Marques indisponibles" storageKey="brands-error">
        <p className="muted">{error}</p>
        <button type="button" className="button button--primary" onClick={load}>Réessayer</button>
      </Panel>
    );
  }

  return (
    <div className="admin-panel">
      <Panel
        title="Marques"
        subtitle="Logos affichés dans le footer et associés aux produits"
        storageKey="brands-table"
        collapsible={false}
        bodyClassName="panel__body--flush"
        actions={
          <button type="button" className="button button--primary button--sm" onClick={openCreate}>
            + Nouvelle marque
          </button>
        }
      >
        <DataTable
          columns={columns}
          rows={brands}
          rowKey={(brand) => brand._id}
          pageSizeKey="admin-brands"
          emptyLabel="Aucune marque enregistrée."
        />
      </Panel>

      {formOpen && (
        <Panel
          title={editing ? 'Modifier la marque' : 'Nouvelle marque'}
          storageKey="brands-form"
          actions={
            <button type="button" className="button button--ghost button--sm" onClick={closeForm}>
              Fermer
            </button>
          }
        >
          <form onSubmit={handleSubmit}>
            <div className="admin-form__grid">
              <label className="field">
                <span>Nom</span>
                <input
                  className="input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  maxLength={80}
                />
              </label>

              <label className="field">
                <span>Site web</span>
                <input
                  className="input"
                  value={website}
                  onChange={(event) => setWebsite(event.target.value)}
                  placeholder="https://…"
                  maxLength={200}
                />
              </label>

              <div className="admin-form__wide">
                <ImageDropzone
                  value={logo ? [logo] : []}
                  onChange={(urls) => setLogo(urls[0] || '')}
                  max={1}
                  label="Logo de la marque"
                  hint="PNG, JPEG, WebP ou GIF — 2 Mo maximum."
                />
              </div>
            </div>

            <div className="admin-form__actions">
              <button type="submit" className="button button--primary" disabled={saving}>
                {saving ? 'Enregistrement…' : editing ? 'Enregistrer' : 'Créer la marque'}
              </button>
            </div>
          </form>
        </Panel>
      )}
    </div>
  );
};

export default AdminBrandsPage;
