'use client';

import { useTranslation } from '@/app/i18n/TranslationProvider';

const FIDE_RULES_URL = 'https://handbook.fide.com/chapter/E012023';
export function RulesPanel() {
  const { t } = useTranslation();
  return (
    <section>
      <h3 className="text-sm font-semibold">{t('rules.title')}</h3>
      <p className="mt-1 text-xs text-muted">{t('rules.subtitle')}</p>
      <div className="mt-4 space-y-2">
        {['goal','legality','opening','filter','endgame'].map(key => (
          <div key={key} className="rounded-lg bg-background p-3">
            <h4 className="text-sm font-semibold">{t(`rules.${key}.title`)}</h4>
            <p className="mt-1 text-sm text-muted">{t(`rules.${key}.body`)}</p>
          </div>
        ))}
        <a href={FIDE_RULES_URL} target="_blank" rel="noreferrer noopener" className="inline-block text-sm font-semibold text-accent underline underline-offset-2">{t('rules.official.link')}</a>
      </div>
    </section>
  );
}
