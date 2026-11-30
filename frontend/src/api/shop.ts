import api from '../utils/request';
import type { Brand, ShopSettings } from '../types';

/** Réglages publics de la boutique (nom, contact, horaires, réseaux sociaux). */
export const getSettings = async (): Promise<ShopSettings> => {
  const { data } = await api.get<ShopSettings>('/settings');
  return data;
};

/** Marques publiques (footer, formulaires produit). */
export const listBrands = async (): Promise<Brand[]> => {
  const { data } = await api.get<Brand[]>('/brands');
  return data;
};
