import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';

const LANGUAGES = [
  { code: 'en', label: 'EN', full: 'English', flag: '🇬🇧' },
  { code: 'hi', label: 'HI', full: 'हिन्दी', flag: '🇮🇳' },
  { code: 'de', label: 'DE', full: 'Deutsch', flag: '🇩🇪' },
];

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const current = LANGUAGES.find((l) => l.code === i18n.language?.substring(0, 2)) || LANGUAGES[0];

  const handleChange = (code) => {
    i18n.changeLanguage(code);
    localStorage.setItem('klugmed-language', code);
    // Force document lang attribute update for accessibility + html-lang detection
    document.documentElement.lang = code;
    setOpen(false);
  };

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 h-10 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition-all"
        title="Change language"
        aria-label="Language selector"
      >
        <Globe className="h-4 w-4" />
        <span className="hidden sm:block">{current.label}</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-1 w-40 rounded-xl bg-white shadow-xl border border-gray-100 z-50 overflow-hidden">
          {LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              onClick={() => handleChange(lang.code)}
              className={`flex w-full items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-gray-50 ${
                current.code === lang.code
                  ? 'bg-blue-50 text-brand-blue font-semibold'
                  : 'text-gray-700'
              }`}
            >
              <span className="text-base">{lang.flag}</span>
              <span>{lang.full}</span>
              {current.code === lang.code && (
                <span className="ml-auto h-2 w-2 rounded-full bg-blue-500" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
