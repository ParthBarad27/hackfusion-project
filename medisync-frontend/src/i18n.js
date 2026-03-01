import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// Import locale JSON synchronously — bundled at build time, zero async, zero race condition.
// This guarantees translations are available on the very first render.
import en from './locales/en.json';
import hi from './locales/hi.json';
import mr from './locales/mr.json';

const SUPPORTED_LANGS = ['en', 'hi', 'mr'];

// Read persisted language — fall back to English
const savedLang = localStorage.getItem('klugmed-language');
const initialLng = SUPPORTED_LANGS.includes(savedLang) ? savedLang : 'en';

// Set document lang attribute immediately
document.documentElement.lang = initialLng;

i18n
  .use(initReactI18next)
  .init({
    lng: initialLng,
    fallbackLng: 'en',
    supportedLngs: SUPPORTED_LANGS,
    debug: false,
    // All resources loaded synchronously — no fetch needed
    resources: {
      en: { translation: en },
      hi: { translation: hi },
      mr: { translation: mr },
    },
    interpolation: {
      escapeValue: false,
    },
    // Disable all auto-detection so only our stored value is used
    detection: undefined,
    react: {
      useSuspense: false,
    },
  });

export default i18n;
