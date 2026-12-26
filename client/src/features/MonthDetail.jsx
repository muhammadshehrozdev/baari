import { useState } from 'react';
import { api } from '../api/client.js';
import { useChange } from '../api/hooks.js';
import { PaymentStatus } from '../components/PaymentStatus.jsx';
import { Button, ErrorText } from '../components/ui.jsx';
import { useI18n } from '../i18n/index.jsx';
import { firstName, formatDate, money } from '../lib/format.js';
import { whatsAppLink } from '../lib/share.js';
import { PhotoDialog, RecordDialog, RejectDialog } from './PaymentDialogs.jsx';

function OrganizerActions({ round, member, payment, open }) {
  const { t } = useI18n();
  const confirm = useChange(() => api(`/payments/${payment.id}/confirm`, { method: 'POST' }));
  if (!payment || payment.status === 'rejected') {
    return (
      <Button kind="quiet small" onClick={() => open({ type: 'record', member })} about={member.name}>
        {t('month.record')}
      </Button>
    );
  }
  const sendBack = (
    <Button kind="quiet small" onClick={() => open({ type: 'reject', member, payment })} about={member.name}>
      {t('month.send_back')}
    </Button>
  );
  if (payment.status === 'confirmed') return round.handedOverAt ? null : sendBack;
  return (
    <>
      <Button kind="primary small" busy={confirm.isPending} onClick={() => confirm.mutate()} about={member.name}>
        {t('month.confirm')}
      </Button>
      {sendBack}
      <ErrorText error={confirm.error} />
    </>
  );
}

function MemberRow({ committee, round, member, open }) {
  const { t } = useI18n();
  const payment = round.payments[member.id];
  const isMe = member.id === committee.viewerId;
  const details = payment && [
    t(`method.${payment.method}`),
    formatDate(payment.paidOn),
    payment.status === 'confirmed' && !payment.onTime && t('payment.was_late'),
    payment.recordedByOrganizer && t('payment.recorded'),
  ].filter(Boolean).join(' · ');
  return (
    <li>
      <span>
        <strong>{member.name}{isMe && <em> ({t('common.you')})</em>}</strong>
        {details && <small>{details}</small>}
        {payment?.note && <small>{t('payment.note', { note: payment.note })}</small>}
        {payment?.reason && <small>{t('payment.reason', { reason: payment.reason })}</small>}
      </span>
      <PaymentStatus payment={payment} round={round} />
      <span className="actions">
        {payment?.hasProof && (
          <Button kind="quiet small" onClick={() => open({ type: 'photo', member, payment })} about={member.name}>
            {t('month.photo')}
          </Button>
        )}
        {committee.role.organizer && <OrganizerActions {...{ round, member, payment, open }} />}
      </span>
    </li>
  );
}

export function MonthDetail({ committee, round }) {
  const { t } = useI18n();
  const [dialog, setDialog] = useState(null);
  const recipient = committee.members.find((m) => m.id === round.recipientId);
  const unpaid = committee.members.filter((m) => !round.payments[m.id] || round.payments[m.id].status === 'rejected');
  const close = () => setDialog(null);
  const reminder = t('month.reminder', {
    committee: committee.name, month: round.round, amount: money(committee.amount), date: formatDate(round.dueDate),
    names: unpaid.map((m) => firstName(m.name)).join(', '),
  });
  return (
    <section aria-label={t('month.title', { month: round.round })}>
      <div className="section-head">
        <div>
          <h2>{t('month.title', { month: round.round })}</h2>
          <p className="muted">{t('month.facts', { date: formatDate(round.dueDate), name: recipient.name, pot: money(committee.pot) })}</p>
        </div>
        {committee.role.organizer && unpaid.length > 0 && round.round <= committee.currentRound && (
          <a className="button secondary" href={whatsAppLink(reminder)} target="_blank" rel="noreferrer">{t('month.remind')}</a>
        )}
      </div>
      <ul className="rows month-rows">
        {committee.members.map((member) => (
          <MemberRow key={member.id} {...{ committee, round, member }} open={setDialog} />
        ))}
      </ul>
      {dialog?.type === 'record' && <RecordDialog {...{ committee, round }} member={dialog.member} onClose={close} />}
      {dialog?.type === 'reject' && <RejectDialog payment={dialog.payment} member={dialog.member} onClose={close} />}
      {dialog?.type === 'photo' && <PhotoDialog payment={dialog.payment} member={dialog.member} onClose={close} />}
    </section>
  );
}
