import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { getSettings } from '../api/shop';
import type { ShopSettings } from '../types';

export const DEFAULT_SETTINGS: ShopSettings = {
  appName: 'NovaTech',
  email: 'contact@novatech.fr',
  phone: '+216 31 31 00 00',
  fax: '',
  address: '',
  hoursOpen: '09:00',
  hoursClose: '18:00',
  social: { facebook: '', instagram: '', twitter: '', youtube: '', linkedin: '', tiktok: '' }
};

interface SettingsValue {
  settings: ShopSettings;
  refresh: () => Promise<void>;
}

const SettingsContext = createContext<SettingsValue>({
  settings: DEFAULT_SETTINGS,
  refresh: async () => undefined
});

/** Charge les réglages publics de la boutique et les expose à toute l'app. */
export const SettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SETTINGS);

  const refresh = useCallback(async () => {
    try {
      setSettings(await getSettings());
    } catch {
      // Réglages indisponibles : on garde les valeurs par défaut.
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (settings.appName) {
      document.title = `${settings.appName} — Matériel informatique`;
    }
  }, [settings.appName]);

  const value = useMemo(() => ({ settings, refresh }), [settings, refresh]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
};

export const useSettings = (): SettingsValue => useContext(SettingsContext);
