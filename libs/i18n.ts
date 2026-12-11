import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ptBR from '@/src/locales/pt-br';
import esMX from '@/src/locales/es-mx';
import enUS from '@/src/locales/en-us';
import { SUPPORTED_LOCALES } from '@/src/shared/constants/locale';

export const LANGUAGE_STORAGE_KEY = 'white-label-stock-chat:language';

const savedLanguage = (typeof window !== 'undefined' ? localStorage.getItem(LANGUAGE_STORAGE_KEY) : null) ?? 'pt-br';

i18n
  .use(initReactI18next)
  .init({
    lng: savedLanguage,
    fallbackLng: 'pt-br',
    supportedLngs: [...SUPPORTED_LOCALES],
    resources: {
      'pt-br': { translation: ptBR },
      'es-mx': { translation: esMX },
      'en-us': { translation: enUS },
    },
    interpolation: {
      escapeValue: false,
    },
    lowerCaseLng: true,
  });

const HTML_LANG: Record<string, string> = { 'pt-br': 'pt-BR', 'es-mx': 'es-MX', 'en-us': 'en-US' };

function syncDocumentLang(language: string) {
  if (typeof document !== 'undefined') document.documentElement.lang = HTML_LANG[language] ?? 'pt-BR';
}

i18n.on('languageChanged', syncDocumentLang);
syncDocumentLang(i18n.language);

export default i18n;
