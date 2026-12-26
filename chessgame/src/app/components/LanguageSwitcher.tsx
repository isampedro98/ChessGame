'use client';

import { useTranslation } from '@/app/i18n/TranslationProvider';

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useTranslation();
  return (
    <div role="group" aria-label={t('controls.language')} className="flex gap-1">
      {(['en', 'es'] as const).map(language => (
        <button key={language} type="button" aria-pressed={locale === language} aria-label={language === 'en' ? 'English' : 'Español'}
          className="cg-button cg-button--small" onClick={() => setLocale(language)}>
          {language.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
