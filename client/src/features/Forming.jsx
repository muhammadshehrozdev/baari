import { useState } from 'react';
import { api } from '../api/client.js';
import { useChange } from '../api/hooks.js';
import { Button, ConfirmButton, CopyButton, Dialog, ErrorText, Field } from '../components/ui.jsx';
import { useI18n } from '../i18n/index.jsx';
import { formatDate, money } from '../lib/format.js';
import { inviteLink, whatsAppLink } from '../lib/share.js';

function InvitePanel({ committee }) {
  const { t } = useI18n();
  const link = inviteLink(committee.inviteCode);
  const renew = useChange(() => api(`/committees/${committee.id}/invite`, { method: 'POST' }));
  const message = t('forming.whatsapp', {
    name: committee.name, amount: money(committee.amount), seats: committee.seats, link,
  });
  return (
    <section className="panel">
      <h2>{t('forming.invite_title', { count: committee.seats - committee.members.length })}</h2>
      <p>{t('forming.invite_text')}</p>
      <p className="code-line">{link}</p>
      <div className="actions">
        <a className="button primary" href={whatsAppLink(message)} target="_blank" rel="noreferrer">{t('forming.send_whatsapp')}</a>
        <CopyButton text={link} label={t('forming.copy_link')} />
        <ConfirmButton
          label={t('forming.new_link')}
          title={t('forming.new_link')}
          text={t('forming.new_link_text')}
          action={renew}
        />
      </div>
    </section>
  );
}

function RecordText({ record }) {
  const { t } = useI18n();
  if (record.onTime + record.late === 0) return t('forming.record_none');
  return t('forming.record', record);
}

function Requests({ committee }) {
  const { t } = useI18n();
  const answer = useChange(({ memberId, method }) => api(`/committees/${committee.id}/members/${memberId}`, { method }));
  return (
    <section className="panel attention">
      <h2>{t('forming.requests_title', { count: committee.requests.length })}</h2>
      <p>{t('forming.requests_text')}</p>
      <ul className="rows">
        {committee.requests.map((person) => (
          <li key={person.id}>
            <span><strong>{person.name}</strong><small><RecordText record={person.record} /></small></span>
            <span className="actions">
              <Button kind="primary small" disabled={answer.isPending} onClick={() => answer.mutate({ memberId: person.id, method: 'POST' })} about={person.name}>
                {t('forming.approve')}
              </Button>
              <Button kind="quiet small" disabled={answer.isPending} onClick={() => answer.mutate({ memberId: person.id, method: 'DELETE' })} about={person.name}>
                {t('forming.decline')}
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <ErrorText error={answer.error} />
    </section>
  );
}

function PlanDialog({ committee, open, onClose }) {
  const { t } = useI18n();
  const [form, setForm] = useState({ startDate: committee.startDate, seats: committee.seats });
  const save = useChange(
    () => api(`/committees/${committee.id}`, { method: 'PATCH', body: { ...form, seats: Number(form.seats) } }),
    { onSuccess: onClose },
  );
  return (
    <Dialog title={t('forming.change_plan')} open={open} onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
        <Field label={t('new.start')}>
          {(props) => <input {...props} type="date" required min={committee.today} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />}
        </Field>
        <Field label={t('new.seats')} hint={t('forming.seats_hint', { count: committee.members.length })}>
          {(props) => <input {...props} type="number" required min={Math.max(2, committee.members.length)} max={24} value={form.seats} onChange={(e) => setForm({ ...form, seats: e.target.value })} />}
        </Field>
        <ErrorText error={save.error} />
        <Button type="submit" busy={save.isPending}>{t('common.save')}</Button>
      </form>
    </Dialog>
  );
}

function SealPanel({ committee }) {
  const { t } = useI18n();
  const seal = useChange(() => api(`/committees/${committee.id}/seal`, { method: 'POST' }));
  return (
    <section className="panel attention">
      <h2>{t('forming.full_title')}</h2>
      <p>{t('forming.full_text', { date: formatDate(committee.startDate) })}</p>
      <ErrorText error={seal.error} />
      <Button busy={seal.isPending} onClick={() => seal.mutate()}>{t('forming.seal')}</Button>
    </section>
  );
}

export function Forming({ committee }) {
  const { t } = useI18n();
  const [planOpen, setPlanOpen] = useState(false);
  const free = committee.seats - committee.members.length;
  if (!committee.role.organizer) {
    return (
      <section className="panel">
        <h2>{free > 0 ? t('forming.waiting_title', { count: free }) : t('forming.waiting_seal_title')}</h2>
        <p>{t('forming.waiting_text', { organizer: committee.organizer.name })}</p>
      </section>
    );
  }
  return (
    <>
      {committee.requests.length > 0 && <Requests committee={committee} />}
      {free > 0 ? <InvitePanel committee={committee} /> : <SealPanel committee={committee} />}
      <Button kind="quiet" onClick={() => setPlanOpen(true)}>{t('forming.change_plan')}</Button>
      <PlanDialog key={String(planOpen)} committee={committee} open={planOpen} onClose={() => setPlanOpen(false)} />
    </>
  );
}
