'use client';

import { useEffect, useRef, type ReactNode } from 'react';

export function GameDialog({ title, titleId, onClose, children }: {
  title: string; titleId: string; onClose: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  return (
    <dialog ref={ref} className="cg-dialog" aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onClose(); }}>
      <h2 id={titleId} className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </dialog>
  );
}
