import { Link, Navigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useChange, useInvite, useMe } from '../api/hooks.js';
import { Button, ErrorText, Loaded } from '../components/ui.jsx';
import { useI18n } from '../i18n/index.jsx';
import { formatDate, money } from '../lib/format.js';

function Invite({ invite, code }) {
  const { t } = useI18n();
  const { data: me } = useMe();
  const ask = useChange(() => api(`/invites/${code}`, { method: 'POST' }));
  if (invite.committeeId) return <Navigate to={`/c/${invite.committeeId}`} replace />;
  const next = `?next=${encodeURIComponent(`/join/${code}`)}`;

  let action;
  if (invite.waiting) action = <p className="notice good">{t('invite.waiting', { organizer: invite.organizer })}</p>;
  else if (!invite.open) action = <p className="notice">{t('invite.closed')}</p>;
  else if (invite.seatsLeft === 0) action = <p className="notice">{t('invite.full')}</p>;
  else if (!me) {
    action = (
      <div className="actions">
        <Link className="button primary" to={`/register${next}`}>{t('invite.register')}</Link>
        <Link className="button secondary" to={`/login${next}`}>{t('invite.login')}</Link>
      </div>
    );
  } else action = <Button busy={ask.isPending} onClick={() => ask.mutate()}>{t('invite.ask')}</Button>;

  return (
    <div className="narrow">
      <p className="lead">{t('invite.from', { organizer: invite.organizer })}</p>
      <h1>{invite.name}</h1>
      <dl className="facts">
        <div><dt>{t('facts.monthly')}</dt><dd>{money(invite.amount)}</dd></div>
        <div><dt>{t('facts.pot')}</dt><dd>{money(invite.pot)}</dd></div>
        <div><dt>{t('facts.people')}</dt><dd>{invite.seats}</dd></div>
        <div><dt>{t('facts.start')}</dt><dd>{formatDate(invite.startDate)}</dd></div>
      </dl>
      <p>{t('invite.explain', { seats: invite.seats, amount: money(invite.amount), pot: money(invite.pot) })}</p>
      <ErrorText error={ask.error} />
      {action}
    </div>
  );
}

export function InvitePage() {
  const { code } = useParams();
  const query = useInvite(code);
  return <Loaded query={query}>{(invite) => <Invite invite={invite} code={code} />}</Loaded>;
}
