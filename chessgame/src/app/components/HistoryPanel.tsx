'use client';

import type { HistoryEntry } from '@/app/hooks/useChessUI';
import { useTranslation } from '@/app/i18n/TranslationProvider';

export function HistoryPanel({ history, title, emptyState }: { history: HistoryEntry[]; title: string; emptyState: string }) {
  const { t } = useTranslation();
  return (
    <section>
      <h3 className="mb-3 text-sm font-semibold">{title} <span className="text-xs font-normal text-muted">({history.length})</span></h3>
      {history.length === 0 ? <p className="rounded-lg bg-background p-4 text-sm text-muted">{emptyState}</p> : (
        <ol className="max-h-[420px] space-y-1 overflow-y-auto pr-1">
          {history.map(({ sequence, title: entryTitle, notes }) => (
            <li key={sequence} className={`rounded-lg px-3 py-2 ${sequence === history.length ? 'bg-accent/10 text-accent' : 'bg-background'}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-xs text-muted">{sequence}.</span>
                <span className="font-mono text-sm font-semibold">{entryTitle}</span>
              </div>
              {notes.map((note, index) => <p key={index} className="mt-1 text-xs text-muted">{t(note.key, note.params)}</p>)}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
