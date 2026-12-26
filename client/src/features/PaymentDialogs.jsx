import { useState } from 'react';
import { api } from '../api/client.js';
import { useChange } from '../api/hooks.js';
import { Button, Dialog, ErrorText, Field } from '../components/ui.jsx';
import { useI18n } from '../i18n/index.jsx';
import { money } from '../lib/format.js';
import { shrinkPhoto } from '../lib/photo.js';

const METHODS = ['cash', 'bank', 'easypaisa', 'jazzcash', 'other'];

function MethodField({ value, onChange }) {
  const { t } = useI18n();
  return (
    <Field label={t('pay.method')}>
      {(props) => (
        <select {...props} value={value} onChange={(event) => onChange(event.target.value)}>
          {METHODS.map((method) => <option key={method} value={method}>{t(`method.${method}`)}</option>)}
        </select>
      )}
    </Field>
  );
}

export function PayDialog({ committee, round, onClose }) {
  const { t } = useI18n();
  const [method, setMethod] = useState('easypaisa');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState(null);
  const send = useChange(async () => {
    const form = new FormData();
    form.set('round', round.round);
    form.set('method', method);
    form.set('note', note);
    if (photo) form.set('photo', await shrinkPhoto(photo), 'receipt.jpg');
    return api(`/committees/${committee.id}/payments`, { method: 'POST', form });
  }, { onSuccess: onClose });

  return (
    <Dialog title={t('pay.title', { month: round.round })} open onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); send.mutate(); }}>
        <p>{t('pay.text', { amount: money(committee.amount), organizer: committee.organizer.name })}</p>
        <MethodField value={method} onChange={setMethod} />
        <Field label={t('pay.photo')} hint={t('pay.photo_hint')}>
          {(props) => <input {...props} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhoto(e.target.files[0] ?? null)} />}
        </Field>
        <Field label={t('pay.note')}>
          {(props) => <input {...props} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />}
        </Field>
        <ErrorText error={send.error} />
        <Button type="submit" busy={send.isPending}>{t('pay.send')}</Button>
      </form>
    </Dialog>
  );
}

export function RecordDialog({ committee, round, member, onClose }) {
  const { t } = useI18n();
  const [method, setMethod] = useState('cash');
  const [paidOn, setPaidOn] = useState(committee.today);
  const send = useChange(() => api(`/committees/${committee.id}/payments/record`, {
    method: 'POST', body: { round: round.round, memberId: member.id, method, paidOn },
  }), { onSuccess: onClose });
  return (
    <Dialog title={t('record.title', { name: member.name })} open onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); send.mutate(); }}>
        <p>{t('record.text', { amount: money(committee.amount), month: round.round })}</p>
        <MethodField value={method} onChange={setMethod} />
        <Field label={t('record.paid_on')}>
          {(props) => <input {...props} type="date" required max={committee.today} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />}
        </Field>
        <ErrorText error={send.error} />
        <Button type="submit" busy={send.isPending}>{t('record.save')}</Button>
      </form>
    </Dialog>
  );
}

export function RejectDialog({ payment, member, onClose }) {
  const { t } = useI18n();
  const [reason, setReason] = useState('');
  const send = useChange(
    () => api(`/payments/${payment.id}/reject`, { method: 'POST', body: { reason } }),
    { onSuccess: onClose },
  );
  return (
    <Dialog title={t('reject.title', { name: member.name })} open onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); send.mutate(); }}>
        <Field label={t('reject.reason')} hint={t('reject.reason_hint', { name: member.name })}>
          {(props) => <input {...props} required minLength={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />}
        </Field>
        <ErrorText error={send.error} />
        <Button type="submit" busy={send.isPending}>{t('reject.send')}</Button>
      </form>
    </Dialog>
  );
}

export function HandOverDialog({ committee, round, recipient, onClose }) {
  const { t } = useI18n();
  const [method, setMethod] = useState('bank');
  const [note, setNote] = useState('');
  const [accepted, setAccepted] = useState(false);
  const missing = committee.seats - round.confirmed;
  const send = useChange(() => api(`/committees/${committee.id}/rounds/${round.round}/hand-over`, {
    method: 'POST', body: { method, note, acceptMissing: accepted },
  }), { onSuccess: onClose });
  return (
    <Dialog title={t('hand_over.title', { name: recipient.name })} open onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); send.mutate(); }}>
        <p>{t('hand_over.text', { pot: money(committee.pot), name: recipient.name })}</p>
        <MethodField value={method} onChange={setMethod} />
        <Field label={t('pay.note')}>
          {(props) => <input {...props} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />}
        </Field>
        {missing > 0 && (
          <label className="check-row warning">
            <input type="checkbox" required checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
            <span>{t('hand_over.missing', { count: missing, amount: money(missing * committee.amount) })}</span>
          </label>
        )}
        <ErrorText error={send.error} />
        <Button type="submit" busy={send.isPending}>{t('hand_over.confirm')}</Button>
      </form>
    </Dialog>
  );
}

export function PhotoDialog({ payment, member, onClose }) {
  const { t } = useI18n();
  return (
    <Dialog title={t('photo.title', { name: member.name })} open onClose={onClose}>
      <img className="receipt" src={`/api/payments/${payment.id}/photo`} alt={t('photo.alt', { name: member.name })} />
    </Dialog>
  );
}
