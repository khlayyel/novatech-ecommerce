import App from '../../App';
import { useI18n } from '../../i18n';

/**
 * Remonte l'application au changement de langue : l'interface repart du
 * français puis le traducteur d'interface applique la langue choisie.
 */
const LocalizedApp = () => {
  const { locale } = useI18n();
  return <App key={locale} />;
};

export default LocalizedApp;
