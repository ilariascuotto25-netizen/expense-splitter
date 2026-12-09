import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  /** Changes whenever a new toast appears, so the host is looked up again. */
  toastKey: unknown;
  /** Text announced to screen readers. */
  message: string | null;
  children: ReactNode;
}

/**
 * Where toasts render. An open modal <dialog> sits in the browser's top layer and
 * makes the rest of the page inert, so a toast on the page would be hidden behind
 * the backdrop and its Undo button unclickable. While a dialog is open, the toast
 * is rendered inside it instead. The polite live region always stays on the page.
 */
export function ToastRegion({ toastKey, message, children }: Props) {
  const [host, setHost] = useState<HTMLDialogElement | null>(null);

  useLayoutEffect(() => {
    setHost(document.querySelector<HTMLDialogElement>('dialog[open]'));
  }, [toastKey]);

  // When that dialog closes, move the toast back onto the page.
  useEffect(() => {
    if (!host) return;
    const onClose = () => setHost(null);
    host.addEventListener('close', onClose);
    return () => host.removeEventListener('close', onClose);
  }, [host]);

  return (
    <>
      <div className="toast-region" role="status" aria-live="polite">
        {host ? <span className="visually-hidden">{message}</span> : children}
      </div>
      {host && createPortal(<div className="toast-region toast-region--in-dialog">{children}</div>, host)}
    </>
  );
}
