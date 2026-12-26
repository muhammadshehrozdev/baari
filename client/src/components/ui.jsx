import { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { useI18n } from '../i18n/index.jsx';
import { NotFound } from './NotFound.jsx';

// In a list, `about` tells screen readers whose button it is: "Send back: Bilal".
export function Button({ kind = 'primary', busy = false, disabled, about, children, ...props }) {
  return (
    <button
      type="button"
      className={`button ${kind}`}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      aria-label={about && `${children}: ${about}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Field({ label, hint, error, children }) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
      {children({ id, 'aria-describedby': described, 'aria-invalid': error ? true : undefined })}
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

export function ErrorText({ error }) {
  const { t } = useI18n();
  if (!error) return null;
  const fields = (error.details?.fields ?? ['value']).map((field) => t(`field.${field}`)).join(', ');
  return (
    <p className="error-text" role="alert">
      {t(`error.${error.code ?? 'SERVER_ERROR'}`, { fields, count: error.details?.missing })}
    </p>
  );
}

export function Dialog({ title, open, onClose, children }) {
  const { t } = useI18n();
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    if (open && !ref.current.open) ref.current.showModal();
    if (!open && ref.current.open) ref.current.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => { if (event.target === ref.current) onClose(); }}
    >
      {open && (
        <div className="dialog-body">
          <header>
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="icon-button" onClick={onClose} aria-label={t('common.close')}><X /></button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function CopyButton({ text, label, kind = 'secondary' }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      window.prompt(label, text);
    }
  };
  return (
    <Button kind={kind} onClick={copy}>
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      <span aria-live="polite">{copied ? t('common.copied') : label}</span>
    </Button>
  );
}

// A button that asks once more before doing something that cannot be taken back.
export function ConfirmButton({ label, title, text, confirmLabel, action, about, kind = 'quiet' }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button kind={kind} about={about} onClick={() => { action.reset(); setOpen(true); }}>{label}</Button>
      <Dialog title={title} open={open} onClose={() => setOpen(false)}>
        <p>{text}</p>
        <ErrorText error={action.error} />
        <div className="actions">
          <Button kind="danger" busy={action.isPending} onClick={() => action.mutate(undefined, { onSuccess: () => setOpen(false) })}>
            {confirmLabel ?? label}
          </Button>
          <Button kind="secondary" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
        </div>
      </Dialog>
    </>
  );
}

export function Loading() {
  const { t } = useI18n();
  return <p className="loading" role="status">{t('common.loading')}</p>;
}

// The three answers every page has to handle: still loading, failed, or here is the data.
// With `part`, it is only one part of a page that already has its own heading.
export function Loaded({ query, part = false, children }) {
  const { t } = useI18n();
  if (query.data !== undefined) return children(query.data);
  if (query.isPending) return <Loading />;
  if (!part && query.error.code === 'NOT_FOUND') return <NotFound />;
  return (
    <div className="narrow">
      {!part && <h1>{t('common.failed')}</h1>}
      <ErrorText error={query.error} />
      <Button kind="secondary" onClick={() => query.refetch()}>{t('common.try_again')}</Button>
    </div>
  );
}
