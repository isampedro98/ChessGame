'use client';

import { useRef, useState, type ReactNode, type KeyboardEvent } from 'react';

export type WorkspaceTab = { id: string; label: string; content: ReactNode };

export function WorkspaceTabs({ tabs, label }: { tabs: WorkspaceTab[]; label: string }) {
  const [active, setActive] = useState(tabs[0].id);
  const refs = useRef(new Map<string, HTMLButtonElement>());
  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length
      : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length
      : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    setActive(tabs[next].id);
    refs.current.get(tabs[next].id)?.focus();
  }
  return (
    <section className="cg-panel min-w-0 overflow-hidden">
      <div role="tablist" aria-label={label} className="grid border-b border-line px-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map(({ id, label }, index) => (
          <button key={id} ref={el => { if (el) refs.current.set(id, el); else refs.current.delete(id); }}
            type="button" role="tab" id={`cg-tab-${id}`} aria-selected={active === id}
            aria-controls={`cg-panel-${id}`} tabIndex={active === id ? 0 : -1} className="cg-tab"
            onClick={() => setActive(id)} onKeyDown={event => navigate(event, index)}>
            {label}
          </button>
        ))}
      </div>
      {tabs.map(({ id, content }) => (
        <div key={id} role="tabpanel" id={`cg-panel-${id}`} aria-labelledby={`cg-tab-${id}`}
          hidden={active !== id} tabIndex={0} className="p-4 sm:p-5 focus-visible:outline-2 focus-visible:outline-accent">
          {content}
        </div>
      ))}
    </section>
  );
}
