import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useChange } from '../api/hooks.js';
import { Plate } from '../components/Plate.jsx';
import { Button, ErrorText, Field } from '../components/ui.jsx';
import { useI18n } from '../i18n/index.jsx';
import { formatMonth, money, monthsLater } from '../lib/format.js';

const SEATS = { min: 2, max: 24 };
const AMOUNT = { min: 100, max: 1_000_000 };
const dateInDays = (days) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' })
  .format(new Date(Date.now() + days * 24 * 60 * 60 * 1000));

export function NewCommittee() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [today] = useState(() => dateInDays(0));
  const [form, setForm] = useState(() => ({
    name: '', amount: '10000', seats: 10, startDate: dateInDays(14), joining: true,
  }));
  const create = useChange(
    () => api('/committees', { method: 'POST', body: { ...form, amount: Number(form.amount), seats: Number(form.seats) } }),
    { onSuccess: ({ id }) => navigate(`/c/${id}`) },
  );
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });
  const seats = Math.min(SEATS.max, Math.max(SEATS.min, Number(form.seats) || SEATS.min));
  const amount = Number(form.amount) || 0;
  const petals = Array.from({ length: seats }, (_, i) => ({ key: i, name: '', state: i === 0 ? 'now' : 'later' }));

  return (
    <div className="new-committee">
      <form onSubmit={(event) => { event.preventDefault(); create.mutate(); }}>
        <h1>{t('new.title')}</h1>
        <Field label={t('new.name')} hint={t('new.name_hint')}>
          {(props) => <input {...props} value={form.name} onChange={set('name')} required minLength={2} maxLength={60} />}
        </Field>
        <Field label={t('new.amount')}>
          {(props) => (
            <input {...props} type="number" inputMode="numeric" value={form.amount} onChange={set('amount')} required min={AMOUNT.min} max={AMOUNT.max} />
          )}
        </Field>
        <Field label={t('new.seats')} hint={t('new.seats_hint')}>
          {(props) => (
            <input {...props} type="number" inputMode="numeric" value={form.seats} onChange={set('seats')} required min={SEATS.min} max={SEATS.max} />
          )}
        </Field>
        <Field label={t('new.start')} hint={t('new.start_hint')}>
          {(props) => <input {...props} type="date" value={form.startDate} onChange={set('startDate')} required min={today} />}
        </Field>
        <label className="check-row">
          <input type="checkbox" checked={form.joining} onChange={(event) => setForm({ ...form, joining: event.target.checked })} />
          <span>{t('new.joining')}</span>
        </label>
        <ErrorText error={create.error} />
        <Button type="submit" busy={create.isPending}>{t('new.create')}</Button>
      </form>
      <aside>
        <Plate petals={petals} label="" title={money(amount * seats)} subtitle={t('plate.each_month')} />
        <p aria-live="polite">
          {t('new.summary', {
            seats, amount: money(amount), pot: money(amount * seats), end: form.startDate && formatMonth(monthsLater(form.startDate, seats - 1)),
          })}
        </p>
      </aside>
    </div>
  );
}
