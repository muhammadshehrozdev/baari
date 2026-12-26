import { createContext, use, useCallback, useEffect, useMemo, useState } from 'react';
import { readStored, store } from '../lib/storage.js';
import { en } from './en.js';
import { ur } from './ur.js';

export const LANGUAGES = { en: 'English', ur: 'Roman Urdu' };
const texts = { en, ur };
const I18nContext = createContext(null);

export function translate(language, key, values = {}) {
  let text = texts[language][key] ?? en[key] ?? key;
  if (typeof text === 'object') text = values.count === 1 ? text.one : text.other;
  return text.replace(/\{(\w+)\}/g, (_match, name) => values[name] ?? '');
}

export function I18nProvider({ children, initial }) {
  const [language, setLanguage] = useState(() => {
    const saved = initial ?? readStored('baari-language');
    return saved in texts ? saved : 'en';
  });
  useEffect(() => {
    store('baari-language', language);
    document.documentElement.lang = language === 'ur' ? 'ur-Latn' : 'en';
  }, [language]);
  const t = useCallback((key, values) => translate(language, key, values), [language]);
  const value = useMemo(() => ({ language, setLanguage, t }), [language, t]);
  return <I18nContext value={value}>{children}</I18nContext>;
}

export const useI18n = () => use(I18nContext);
