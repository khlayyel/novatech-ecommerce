import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import AutoTranslate from './components/i18n/AutoTranslate';
import LocalizedApp from './components/i18n/LocalizedApp';
import { I18nProvider } from './i18n';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <AutoTranslate />
      <BrowserRouter>
        <AuthProvider>
          <CartProvider>
            <ToastProvider>
              <LocalizedApp />
            </ToastProvider>
          </CartProvider>
        </AuthProvider>
      </BrowserRouter>
    </I18nProvider>
  </StrictMode>
);
