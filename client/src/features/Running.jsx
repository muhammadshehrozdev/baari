import { useState } from 'react';
import { api } from '../api/client.js';
import { useChange } from '../api/hooks.js';
import { Button, ConfirmButton, ErrorText } from '../components/ui.jsx';
import { useI18n } from '../i18n/index.jsx';
import { firstName, formatDate, formatMoment, formatMonth, money } from '../lib/format.js';
import { HandOverDialog, PayDialog, RecordDialog } from './PaymentDialogs.jsx';

const memberOf = (committee, id) => committee.members.find((m) => m.id === id);
const owes = (round, id) => !round.payments[id] || round.payments[id].status === 'rejected';

function MyPayment({ committee }) {
  const { t } = useI18n();
  const [paying, setPaying] = useState(null);
  const { viewerId, currentRound, rounds, organizer, role } = committee;
  // The oldest unpaid month first. If nothing is owed, the next month can be paid early.
  const round = rounds.find((r) => r.round <= currentRound && owes(r, viewerId));
  const early = !round && rounds.find((r) => r.round > currentRound && owes(r, viewerId));
  // Organizers have nobody to send their own share to. They write it down, and everyone sees that.
  const PaymentDialog = role.organizer ? RecordDialog : PayDialog;
  const dialog = paying && (
    <PaymentDialog committee={committee} round={paying} member={memberOf(committee, viewerId)} onClose={() => setPaying(null)} />
  );

  if (!round) {
    const waiting = rounds[currentRound - 1].payments[viewerId]?.status === 'submitted';
    const paidText = role.organizer ? 'mine.own_paid_text' : 'mine.paid_text';
    return (
      <section className="panel">
        <h2>{t(waiting ? 'mine.sent_title' : 'mine.paid_title', { month: currentRound })}</h2>
        <p>{t(waiting ? 'mine.sent_text' : paidText, { organizer: organizer.name })}</p>
        {early && <Button kind="quiet" onClick={() => setPaying(early)}>{t('mine.pay_early', { month: early.round })}</Button>}
        {dialog}
      </section>
    );
  }
  const sentBack = round.payments[viewerId];
  let text = round.overdue ? 'mine.overdue' : 'mine.due_text';
  if (role.organizer) text = round.overdue ? 'mine.own_overdue' : 'mine.own_due_text';
  return (
    <section className="panel attention">
      <h2>{t('mine.due_title', { amount: money(committee.amount), month: round.round })}</h2>
      {sentBack && <p className="error-text">{t('mine.sent_back', { organizer: organizer.name, reason: sentBack.reason })}</p>}
      <p>{t(text, { date: formatDate(round.dueDate), organizer: organizer.name })}</p>
      <Button onClick={() => setPaying(round)}>{t(sentBack ? 'mine.pay_again' : 'mine.pay')}</Button>
      {dialog}
    </section>
  );
}

function ReceivedPanel({ committee, round }) {
  const { t } = useI18n();
  const received = useChange(() => api(`/committees/${committee.id}/rounds/${round.round}/received`, { method: 'POST' }));
  return (
    <section className="panel attention">
      <h2>{t('received.title', { pot: money(committee.pot) })}</h2>
      <p>{t('received.text', { organizer: committee.organizer.name, time: formatMoment(round.handedOverAt), method: t(`method.${round.method}`) })}</p>
      {round.note && <p>{t('received.note', { note: round.note })}</p>}
      <ErrorText error={received.error} />
      <Button busy={received.isPending} onClick={() => received.mutate()}>{t('received.confirm')}</Button>
    </section>
  );
}

function PotPanel({ committee }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const round = committee.rounds[committee.currentRound - 1];
  const recipient = memberOf(committee, round.recipientId);
  const complete = round.confirmed === committee.seats;
  return (
    <section className={`panel ${complete ? 'attention' : ''}`}>
      <h2>{t('pot.title', { confirmed: round.confirmed, seats: committee.seats })}</h2>
      <p>{t(complete ? 'pot.complete' : 'pot.text', { pot: money(committee.pot), name: recipient.name, date: formatDate(round.dueDate) })}</p>
      <Button kind={complete ? 'primary' : 'secondary'} onClick={() => setOpen(true)}>{t('pot.hand_over')}</Button>
      {open && <HandOverDialog committee={committee} round={round} recipient={recipient} onClose={() => setOpen(false)} />}
    </section>
  );
}

function WaitingForReceipt({ committee, round }) {
  const { t } = useI18n();
  const { name } = memberOf(committee, round.recipientId);
  const undo = useChange(() => api(`/committees/${committee.id}/rounds/${round.round}/hand-over`, { method: 'DELETE' }));
  const laterDone = committee.rounds.slice(round.round).some((r) => r.handedOverAt);
  return (
    <section className="panel">
      <h2>{t('receipt.title', { name: firstName(name), month: round.round })}</h2>
      <p>{t('receipt.text', { pot: money(committee.pot), time: formatMoment(round.handedOverAt) })}</p>
      {committee.role.organizer && !laterDone && (
        <ConfirmButton label={t('receipt.undo')} title={t('receipt.undo')} text={t('receipt.undo_text')} action={undo} />
      )}
    </section>
  );
}

function TurnPanel({ committee }) {
  const { t } = useI18n();
  const mine = committee.rounds.find((r) => r.recipientId === committee.viewerId);
  if (!mine || mine.state === 'handed_over') return null;
  const values = { month: mine.round, date: formatMonth(mine.dueDate), pot: money(committee.pot) };
  const key = { done: 'done', collecting: 'now', upcoming: 'later' }[mine.state];
  return (
    <section className={`panel turn ${key}`}>
      <h2>{t(`turn.${key}_title`, values)}</h2>
      <p>{t(`turn.${key}_text`, values)}</p>
    </section>
  );
}

export function Running({ committee }) {
  const { t } = useI18n();
  const { viewerId, role } = committee;
  const handedOver = committee.rounds.filter((r) => r.state === 'handed_over');
  const collecting = committee.rounds.some((r) => r.state === 'collecting');
  const stillOwes = committee.rounds.some((r) => owes(r, viewerId));
  return (
    <>
      {committee.status === 'completed' && (
        <section className="panel good">
          <h2>{t('completed.title')}</h2>
          <p>{t('completed.text', { count: committee.seats })}</p>
        </section>
      )}
      {handedOver.map((round) => (round.recipientId === viewerId
        ? <ReceivedPanel key={round.round} committee={committee} round={round} />
        : <WaitingForReceipt key={round.round} committee={committee} round={round} />))}
      {role.member && (collecting || stillOwes) && <MyPayment committee={committee} />}
      {role.organizer && collecting && <PotPanel committee={committee} />}
      {role.member && <TurnPanel committee={committee} />}
    </>
  );
}
