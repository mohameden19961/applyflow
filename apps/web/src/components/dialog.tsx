import { X } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { errorMessage } from '../lib/api';
import { cx } from '../lib/cx';
import { Button, IconButton } from './button';
import { FormError } from './field';

interface DialogProps {
  title: string;
  onClose: () => void;
  size?: 'sm' | 'lg';
  children: ReactNode;
}

/**
 * A modal built on <dialog>, which provides the focus trap, the inert background and
 * returning focus. Render it to open it and remove it to close it. Clicking outside
 * does nothing, so a stray click never discards a half-filled form.
 */
export function Dialog({ title, onClose, size = 'sm', children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      // Browsers let a second Escape close the dialog without asking.
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      className={cx(
        'm-auto flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] flex-col rounded-xl border border-line bg-surface p-0 text-ink shadow-2xl max-sm:mb-0 max-sm:max-h-[94dvh] max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none',
        size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-md',
      )}
    >
      <header className="flex items-center justify-between gap-4 border-b border-line py-3 pr-3 pl-5">
        <h2 id={titleId} className="text-base font-semibold">
          {title}
        </h2>
        <IconButton label="Close" onClick={onClose}>
          <X size={18} aria-hidden />
        </IconButton>
      </header>
      {children}
    </dialog>
  );
}

/** The scrolling part of a dialog. */
export const DialogBody = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-5">
    {children}
  </div>
);

export const DialogFooter = ({ children }: { children: ReactNode }) => (
  <footer className="flex items-center justify-end gap-2 border-t border-line px-5 py-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
    {children}
  </footer>
);

interface ConfirmDialogProps {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  const { title, children, confirmLabel, onConfirm, onClose } = props;
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setIsPending(true);
    setError(null);
    try {
      await onConfirm();
    } catch (cause) {
      setError(errorMessage(cause));
      setIsPending(false);
    }
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <DialogBody>
        <div className="leading-relaxed text-ink-2">{children}</div>
        <FormError>{error}</FormError>
      </DialogBody>
      <DialogFooter>
        <Button onClick={onClose}>Keep it</Button>
        <Button variant="danger" onClick={confirm} disabled={isPending}>
          {confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
