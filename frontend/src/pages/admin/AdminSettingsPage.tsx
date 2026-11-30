import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import Panel from '../../components/ui/Panel';
import Spinner from '../../components/Spinner';
import { updateShopSettings } from '../../api/admin';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../utils/request';
import type { ShopSettings } from '../../types';

const SOCIAL_FIELDS: { key: string; label: string; placeholder: string }[] = [
  { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/…' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/…' },
  { key: 'twitter', label: 'X (Twitter)', placeholder: 'https://x.com/…' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/…' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/…' },
  { key: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/…' }
];

/** Paramètres de la boutique : nom, contact, horaires et réseaux sociaux. */
const AdminSettingsPage = () => {
  const { settings, refresh } = useSettings();
  const { showToast } = useToast();

  const [form, setForm] = useState<ShopSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setForm(settings);
    setLoading(false);
  }, [settings]);

  const updateField = (field: keyof ShopSettings, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const updateSocial = (key: string, value: string) => {
    setForm((current) => ({ ...current, social: { ...current.social, [key]: value } }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (form.appName.trim().length < 2) {
      showToast("Le nom de l'application est requis.", 'error');
      return;
    }

    setSaving(true);
    try {
      await updateShopSettings(form);
      await refresh();
      showToast('Paramètres enregistrés.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Enregistrement impossible.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page-center">
        <Spinner label="Chargement des paramètres…" />
      </div>
    );
  }

  return (
    <form className="admin-panel" onSubmit={handleSubmit}>
      <Panel title="Identité" subtitle="Nom affiché dans l'application, la navigation et le footer" storageKey="settings-identity">
        <div className="admin-form__grid">
          <label className="field">
            <span>Nom de l'application</span>
            <input
              className="input"
              value={form.appName}
              onChange={(event) => updateField('appName', event.target.value)}
              required
              maxLength={60}
            />
          </label>
        </div>
      </Panel>

      <Panel title="Contact" subtitle="Coordonnées affichées dans le footer" storageKey="settings-contact">
        <div className="admin-form__grid">
          <label className="field">
            <span>Email</span>
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={(event) => updateField('email', event.target.value)}
              maxLength={120}
            />
          </label>
          <label className="field">
            <span>Téléphone</span>
            <input
              className="input"
              value={form.phone}
              onChange={(event) => updateField('phone', event.target.value)}
              maxLength={40}
            />
          </label>
          <label className="field">
            <span>Fax</span>
            <input
              className="input"
              value={form.fax}
              onChange={(event) => updateField('fax', event.target.value)}
              maxLength={40}
            />
          </label>
          <label className="field">
            <span>Adresse</span>
            <input
              className="input"
              value={form.address}
              onChange={(event) => updateField('address', event.target.value)}
              maxLength={240}
            />
          </label>
        </div>
      </Panel>

      <Panel title="Horaires" subtitle="Heures d'ouverture et de fermeture" storageKey="settings-hours">
        <div className="admin-form__grid">
          <label className="field">
            <span>Ouverture</span>
            <input
              className="input"
              type="time"
              value={form.hoursOpen}
              onChange={(event) => updateField('hoursOpen', event.target.value)}
            />
          </label>
          <label className="field">
            <span>Fermeture</span>
            <input
              className="input"
              type="time"
              value={form.hoursClose}
              onChange={(event) => updateField('hoursClose', event.target.value)}
            />
          </label>
        </div>
      </Panel>

      <Panel title="Réseaux sociaux" subtitle="Laisser vide pour masquer une icône" storageKey="settings-social">
        <div className="admin-form__grid">
          {SOCIAL_FIELDS.map((social) => (
            <label key={social.key} className="field">
              <span>{social.label}</span>
              <input
                className="input"
                value={form.social?.[social.key] ?? ''}
                onChange={(event) => updateSocial(social.key, event.target.value)}
                placeholder={social.placeholder}
                maxLength={240}
              />
            </label>
          ))}
        </div>
      </Panel>

      <Panel
        title="Enregistrement"
        subtitle="Les changements sont appliqués immédiatement après enregistrement"
        storageKey="settings-save"
      >
        <div className="admin-form__actions">
          <button type="submit" className="button button--primary button--lg" disabled={saving}>
            {saving ? 'Enregistrement…' : 'Enregistrer les paramètres'}
          </button>
        </div>
      </Panel>
    </form>
  );
};

export default AdminSettingsPage;
