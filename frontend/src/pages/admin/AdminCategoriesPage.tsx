import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import Panel from '../../components/ui/Panel';
import DataTable from '../../components/ui/DataTable';
import type { Column } from '../../components/ui/DataTable';
import IconButton from '../../components/ui/IconButton';
import Spinner from '../../components/Spinner';
import {
  createCategory,
  createSubcategory,
  deleteCategory,
  deleteCategoryGroup,
  deleteSubcategory,
  listCategories,
  listCategoryGroups,
  updateCategory,
  updateCategoryGroup,
  updateSubcategory,
  upsertCategoryGroup
} from '../../api/admin';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../utils/request';
import type { CategoryGroup, CategoryInfo } from '../../types';

interface GroupRow extends CategoryGroup {
  rowId: string;
  code: string;
  legacyName?: string;
}
interface SubfamilyRow {
  rowId: string;
  code: string;
  familyId: string;
  group: string;
  family: string;
  name: string;
}
type CategoryDialog = { kind: 'category'; id?: string; legacyName?: string; code: string; name: string; description: string; imageUrl?: string };
type FamilyDialog = { kind: 'family'; group: string; name: string; description: string };
type SubfamilyDialog = { kind: 'subfamily'; familyId: string; previousName?: string; name: string };
type DialogState = CategoryDialog | FamilyDialog | SubfamilyDialog;

const AdminCategoriesPage = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [categories, setCategories] = useState<CategoryInfo[]>([]);
  const [savedGroups, setSavedGroups] = useState<CategoryGroup[]>([]);
  const [familyCategoryFilter, setFamilyCategoryFilter] = useState('');
  const [subCategoryFilter, setSubCategoryFilter] = useState('');
  const [subFamilyFilter, setSubFamilyFilter] = useState('');
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [familyList, groupList] = await Promise.all([listCategories(), listCategoryGroups()]);
      setCategories(familyList);
      setSavedGroups(groupList);
    } catch (err) {
      setError(getErrorMessage(err, 'Impossible de charger les catégories.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const groups = useMemo<GroupRow[]>(() => {
    const names = [...new Set([
      ...savedGroups.map((group) => group.name),
      ...categories.map((family) => family.group || '').filter(Boolean)
    ])].sort((a, b) => a.localeCompare(b, 'fr'));
    const usedCodes = new Set(savedGroups.map((group) => group.code).filter(Boolean));
    let fallbackCodeNumber = 1;
    return names.map((name) => {
      const saved = savedGroups.find((group) => group.name === name);
      let code = saved?.code || '';
      if (!code) {
        do {
          code = `CAT-${String(fallbackCodeNumber++).padStart(3, '0')}`;
        } while (usedCodes.has(code));
        usedCodes.add(code);
      }
      return {
        ...(saved ?? { name, imageUrl: '' }),
        rowId: saved?._id || `legacy:${name}`,
        code,
        description: saved?.description || '',
        legacyName: saved?._id ? undefined : name
      };
    });
  }, [savedGroups, categories]);

  const families = useMemo(
    () => categories.filter((family) => !familyCategoryFilter || family.group === familyCategoryFilter),
    [categories, familyCategoryFilter]
  );
  const subfamilyFamilyOptions = useMemo(
    () => categories.filter((family) => !subCategoryFilter || family.group === subCategoryFilter),
    [categories, subCategoryFilter]
  );
  const subfamilies = useMemo<SubfamilyRow[]>(() => categories
    .filter((family) => (!subCategoryFilter || family.group === subCategoryFilter)
      && (!subFamilyFilter || family._id === subFamilyFilter))
    .flatMap((family) => family.subcategories.map((name, index) => ({
      rowId: `${family._id}:${name}`,
      code: family.subcategoryCodes?.[name] || `SF-${String(index + 1).padStart(4, '0')}`,
      familyId: family._id,
      group: family.group || 'Sans catégorie',
      family: family.name,
      name
    }))), [categories, subCategoryFilter, subFamilyFilter]);
  const chosenSubfamilyFamily = categories.find((family) => family._id === subFamilyFilter);
  const defaultSubfamilyFamily = chosenSubfamilyFamily || subfamilyFamilyOptions[0];

  const openNewCategory = () => {
    const maxCode = groups.reduce((max, group) => {
      const number = Number(group.code.match(/(\d+)$/)?.[1] || 0);
      return Math.max(max, number);
    }, 0);
    setDialog({ kind: 'category', code: `CAT-${String(maxCode + 1).padStart(3, '0')}`, name: '', description: '' });
  };

  const saveCategory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (dialog?.kind !== 'category') return;
    const name = dialog.name.trim();
    const code = dialog.code.trim().toUpperCase();
    if (name.length < 2 || code.length < 2) return;
    setBusy('category-save');
    try {
      if (dialog.id) {
        await updateCategoryGroup(dialog.id, name, dialog.imageUrl || '', code, dialog.description);
      } else if (dialog.legacyName) {
        const legacyFamilies = categories.filter((family) => family.group === dialog.legacyName);
        await Promise.all(legacyFamilies.map((family) => updateCategory(family._id, { name: family.name, group: name })));
        await upsertCategoryGroup(name, '', code, dialog.description);
      } else {
        await upsertCategoryGroup(name, '', code, dialog.description);
      }
      setFamilyCategoryFilter(name);
      setSubCategoryFilter(name);
      setSubFamilyFilter('');
      setDialog(null);
      showToast(dialog.id || dialog.legacyName ? 'Catégorie modifiée.' : 'Catégorie créée.', 'success');
      await load();
    } catch (err) { showToast(getErrorMessage(err, 'Enregistrement impossible.'), 'error'); }
    finally { setBusy(null); }
  };

  const removeGroup = async (group: GroupRow) => {
    if (!group._id) {
      showToast('Cette ancienne catégorie ne peut pas être supprimée avant son enregistrement.', 'error');
      return;
    }
    if (!window.confirm(`Supprimer la catégorie « ${group.name} » ? Elle doit être vide.`)) return;
    setBusy(group.rowId);
    try {
      await deleteCategoryGroup(group._id);
      if (familyCategoryFilter === group.name) setFamilyCategoryFilter('');
      if (subCategoryFilter === group.name) { setSubCategoryFilter(''); setSubFamilyFilter(''); }
      showToast(`Catégorie « ${group.name} » supprimée.`, 'success');
      await load();
    } catch (err) { showToast(getErrorMessage(err, 'Suppression impossible.'), 'error'); }
    finally { setBusy(null); }
  };

  const removeFamily = async (family: CategoryInfo) => {
    if (!window.confirm(`Supprimer la famille « ${family.name} » ?`)) return;
    setBusy(family._id);
    try {
      await deleteCategory(family._id);
      if (subFamilyFilter === family._id) setSubFamilyFilter('');
      showToast(`Famille « ${family.name} » supprimée.`, 'success');
      await load();
    } catch (err) { showToast(getErrorMessage(err, 'Suppression impossible.'), 'error'); }
    finally { setBusy(null); }
  };

  const openNewFamily = () => setDialog({ kind: 'family', group: familyCategoryFilter || groups[0]?.name || '', name: '', description: '' });

  const saveFamily = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (dialog?.kind !== 'family') return;
    const name = dialog.name.trim();
    if (name.length < 2 || !dialog.group) return;
    setBusy('family-save');
    try {
      await createCategory({ group: dialog.group, name, description: dialog.description.trim() });
      setFamilyCategoryFilter(dialog.group);
      setSubCategoryFilter(dialog.group);
      setSubFamilyFilter('');
      setDialog(null);
      showToast(`Famille « ${name} » créée.`, 'success');
      await load();
    } catch (err) { showToast(getErrorMessage(err, 'Création de la famille impossible.'), 'error'); }
    finally { setBusy(null); }
  };

  const saveSubfamily = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (dialog?.kind !== 'subfamily') return;
    const name = dialog.name.trim();
    if (name.length < 2) return;
    setBusy('subfamily-save');
    try {
      if (dialog.previousName) await updateSubcategory(dialog.familyId, dialog.previousName, name);
      else await createSubcategory(dialog.familyId, name);
      setDialog(null);
      showToast(dialog.previousName ? 'Sous-famille modifiée.' : 'Sous-famille créée.', 'success');
      await load();
    } catch (err) { showToast(getErrorMessage(err, 'Enregistrement impossible.'), 'error'); }
    finally { setBusy(null); }
  };

  const removeSubfamily = async (row: SubfamilyRow) => {
    if (!window.confirm(`Supprimer la sous-famille « ${row.name} » ?`)) return;
    setBusy(row.rowId);
    try {
      await deleteSubcategory(row.familyId, row.name);
      showToast('Sous-famille supprimée.', 'success');
      await load();
    } catch (err) { showToast(getErrorMessage(err, 'Suppression impossible.'), 'error'); }
    finally { setBusy(null); }
  };

  const groupColumns: Column<GroupRow>[] = [
    { key: 'code', label: 'Code', sortValue: (row) => row.code, render: (row) => <span className="category-code">{row.code}</span> },
    { key: 'name', label: 'Catégorie', render: (row) => <strong>{row.name}</strong>, sortValue: (row) => row.name },
    { key: 'description', label: 'Description', sortValue: (row) => row.description || '', render: (row) => row.description || <span className="muted">—</span> },
    { key: 'actions', label: 'Actions', align: 'right', sortable: false, render: (row) => <div className="admin-row-actions admin-row-actions--end"><IconButton icon="edit" label={`Modifier ${row.name}`} onClick={() => setDialog({ kind: 'category', id: row._id, legacyName: row.legacyName, code: row.code, name: row.name, description: row.description || '', imageUrl: row.imageUrl })} disabled={busy === row.rowId} /><IconButton icon="delete" tone="danger" label={`Supprimer ${row.name}`} onClick={() => void removeGroup(row)} disabled={busy === row.rowId} /></div> }
  ];

  const familyColumns: Column<CategoryInfo>[] = [
    { key: 'code', label: 'Code famille', sortValue: (row) => row.code || '', render: (row) => <span className="category-code">{row.code || '—'}</span> },
    { key: 'name', label: 'Famille', render: (row) => <strong>{row.name}</strong>, sortValue: (row) => row.name },
    { key: 'group', label: 'Catégorie', sortValue: (row) => row.group || '', render: (row) => row.group || <span className="muted">Sans catégorie</span> },
    { key: 'description', label: 'Description', render: (row) => row.description || <span className="muted">—</span> },
    { key: 'actions', label: 'Actions', align: 'right', sortable: false, render: (row) => <div className="admin-row-actions admin-row-actions--end"><IconButton icon="edit" label={`Modifier ${row.name}`} onClick={() => navigate(`/admin/categories/${row._id}/edit`, { state: { group: row.group } })} /><IconButton icon="delete" tone="danger" label={`Supprimer ${row.name}`} onClick={() => void removeFamily(row)} disabled={busy === row._id} /></div> }
  ];

  const subfamilyColumns: Column<SubfamilyRow>[] = [
    { key: 'code', label: 'Code sous-famille', sortValue: (row) => row.code, render: (row) => <span className="category-code">{row.code}</span> },
    { key: 'name', label: 'Sous-famille', sortValue: (row) => row.name },
    { key: 'family', label: 'Famille', render: (row) => <strong>{row.family}</strong>, sortValue: (row) => row.family },
    { key: 'group', label: 'Catégorie', sortValue: (row) => row.group },
    { key: 'actions', label: 'Actions', align: 'right', sortable: false, render: (row) => <div className="admin-row-actions admin-row-actions--end"><IconButton icon="edit" label={`Modifier ${row.name}`} onClick={() => setDialog({ kind: 'subfamily', familyId: row.familyId, previousName: row.name, name: row.name })} disabled={busy === row.rowId} /><IconButton icon="delete" tone="danger" label={`Supprimer ${row.name}`} onClick={() => void removeSubfamily(row)} disabled={busy === row.rowId} /></div> }
  ];

  if (loading && categories.length === 0 && savedGroups.length === 0) return <div className="page-center"><Spinner label="Chargement des catégories…" /></div>;
  if (error) return <Panel title="Catégories indisponibles" storageKey="categories-error"><p className="muted">{error}</p><button type="button" className="button button--primary" onClick={() => void load()}>Réessayer</button></Panel>;

  return (
    <div className="admin-panel category-management">
      <Panel title="Catégories" subtitle="Codes et catégories de premier niveau" collapsible={false} bodyClassName="panel__body--flush" actions={<button type="button" className="button button--primary button--sm" onClick={openNewCategory}>+ Nouvelle catégorie</button>}>
        <DataTable columns={groupColumns} rows={groups} rowKey={(row) => row.rowId} pageSizeKey="admin-categories-groups" emptyLabel="Aucune catégorie enregistrée." />
      </Panel>

      <Panel title="Filtres des familles" subtitle="Affichez les familles d’une catégorie précise" storageKey="category-families-filters">
        <div className="category-table-filters">
          <label className="field"><span>Catégorie</span><select className="input input--select" value={familyCategoryFilter} onChange={(event) => setFamilyCategoryFilter(event.target.value)}><option value="">Toutes les catégories</option>{groups.map((group) => <option key={group.rowId} value={group.name}>{group.name}</option>)}</select></label>
        </div>
      </Panel>
      <Panel title="Familles" subtitle="Chaque famille appartient à une catégorie" collapsible={false} bodyClassName="panel__body--flush" actions={<button type="button" className="button button--primary button--sm" onClick={openNewFamily}>+ Nouvelle famille</button>}>
        <DataTable columns={familyColumns} rows={families} rowKey={(row) => row._id} pageSizeKey="admin-categories-families" emptyLabel="Aucune famille pour cette catégorie." />
      </Panel>

      <Panel title="Filtres des sous-familles" subtitle="Affinez la liste par catégorie et famille" storageKey="category-subfamilies-filters">
        <div className="category-table-filters category-table-filters--two">
          <label className="field"><span>Catégorie</span><select className="input input--select" value={subCategoryFilter} onChange={(event) => { setSubCategoryFilter(event.target.value); setSubFamilyFilter(''); }}><option value="">Toutes les catégories</option>{groups.map((group) => <option key={group.rowId} value={group.name}>{group.name}</option>)}</select></label>
          <label className="field"><span>Famille</span><select className="input input--select" value={subFamilyFilter} onChange={(event) => setSubFamilyFilter(event.target.value)}><option value="">Toutes les familles</option>{subfamilyFamilyOptions.map((family) => <option key={family._id} value={family._id}>{family.name}</option>)}</select></label>
        </div>
      </Panel>
      <Panel title="Sous-familles" subtitle="Chaque sous-famille appartient à une famille" collapsible={false} bodyClassName="panel__body--flush" actions={<button type="button" className="button button--primary button--sm" onClick={() => setDialog({ kind: 'subfamily', familyId: defaultSubfamilyFamily?._id || '', name: '' })}>+ Nouvelle sous-famille</button>}>
        <DataTable columns={subfamilyColumns} rows={subfamilies} rowKey={(row) => row.rowId} pageSizeKey="admin-categories-subfamilies" emptyLabel="Aucune sous-famille pour cette sélection." />
      </Panel>

      {dialog && (
        <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}>
          <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="category-dialog-title">
            <header className="admin-modal__head"><div><h2 id="category-dialog-title">{dialog.kind === 'category' ? (dialog.id || dialog.legacyName ? 'Modifier la catégorie' : 'Nouvelle catégorie') : dialog.kind === 'family' ? 'Nouvelle famille' : dialog.previousName ? 'Modifier la sous-famille' : 'Nouvelle sous-famille'}</h2><p>{dialog.kind === 'category' ? 'Renseignez le code et le nom de la catégorie.' : dialog.kind === 'family' ? 'Choisissez la catégorie parente de cette famille.' : dialog.previousName ? `Famille : ${categories.find((family) => family._id === dialog.familyId)?.name || ''}` : 'Choisissez la famille parente de cette sous-famille.'}</p></div><button type="button" className="icon-btn" onClick={() => setDialog(null)} aria-label="Fermer">×</button></header>
            <form className="admin-modal__body" onSubmit={dialog.kind === 'category' ? (event) => void saveCategory(event) : dialog.kind === 'family' ? (event) => void saveFamily(event) : (event) => void saveSubfamily(event)}>
              {dialog.kind === 'category' ? <>
                <label className="field"><span>Code catégorie</span><input className="input" value={dialog.code} onChange={(event) => setDialog({ ...dialog, code: event.target.value.toUpperCase() })} minLength={2} maxLength={20} required autoFocus /></label>
                <label className="field"><span>Nom de la catégorie</span><input className="input" value={dialog.name} onChange={(event) => setDialog({ ...dialog, name: event.target.value })} minLength={2} maxLength={60} required /></label>
                <label className="field"><span>Description</span><textarea className="input" value={dialog.description} onChange={(event) => setDialog({ ...dialog, description: event.target.value })} maxLength={240} rows={3} /></label>
              </> : dialog.kind === 'family' ? <>
                <label className="field"><span>Catégorie parente</span><select className="input input--select" value={dialog.group} onChange={(event) => setDialog({ ...dialog, group: event.target.value })} required><option value="">Sélectionnez une catégorie</option>{groups.map((group) => <option key={group.rowId} value={group.name}>{group.name}</option>)}</select></label>
                <label className="field"><span>Nom de la famille</span><input className="input" value={dialog.name} onChange={(event) => setDialog({ ...dialog, name: event.target.value })} minLength={2} maxLength={60} required autoFocus /></label>
                <label className="field"><span>Description</span><textarea className="input" value={dialog.description} onChange={(event) => setDialog({ ...dialog, description: event.target.value })} maxLength={240} rows={3} /></label>
              </> : <>
                {!dialog.previousName && <label className="field"><span>Famille parente</span><select className="input input--select" value={dialog.familyId} onChange={(event) => setDialog({ ...dialog, familyId: event.target.value })} required><option value="">Sélectionnez une famille</option>{categories.map((family) => <option key={family._id} value={family._id}>{family.name}{family.group ? ` — ${family.group}` : ''}</option>)}</select></label>}
                <label className="field"><span>Nom de la sous-famille</span><input className="input" value={dialog.name} onChange={(event) => setDialog({ ...dialog, name: event.target.value })} minLength={2} maxLength={60} required autoFocus /></label>
              </>}
              <footer className="admin-modal__actions"><button type="button" className="button button--ghost" onClick={() => setDialog(null)}>Annuler</button><button type="submit" className="button button--primary" disabled={busy !== null || (dialog.kind === 'family' && groups.length === 0) || (dialog.kind === 'subfamily' && !dialog.familyId)}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button></footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

export default AdminCategoriesPage;
