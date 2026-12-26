import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useChange, useCommittee, useMe } from '../api/hooks.js';
import { Plate } from '../components/Plate.jsx';
import { ConfirmButton, Loaded } from '../components/ui.jsx';
import { Forming } from '../features/Forming.jsx';
import { History } from '../features/History.jsx';
import { MonthDetail } from '../features/MonthDetail.jsx';
import { MonthsTable } from '../features/MonthsTable.jsx';
import { People } from '../features/People.jsx';
import { Running } from '../features/Running.jsx';
import { Sealed } from '../features/Sealed.jsx';
import { statusLine } from '../features/statusLine.js';
import { useI18n } from '../i18n/index.jsx';
import { formatDate, money } from '../lib/format.js';
import { petalsOf } from '../lib/plate.js';

// True for a committee that was drawn while this page was open, so the plate fills turn by turn.
function useDrawnNow(status) {
  const [drawnNow, setDrawnNow] = useState(false);
  const before = useRef(status);
  useEffect(() => {
    if (before.current === 'sealed' && status === 'active') setDrawnNow(true);
    before.current = status;
  }, [status]);
  return drawnNow;
}

function PlateSummary({ committee }) {
  const { t } = useI18n();
  const drawnNow = useDrawnNow(committee.status);
  const { status, currentRound, rounds } = committee;
  const subtitle = status === 'active' ? t('plate.month', { month: currentRound }) : t(`plate.${status}`);
  return (
    <figure className="plate-summary">
      <Plate petals={petalsOf(committee)} label={statusLine(committee, t)} title={money(committee.pot)} subtitle={subtitle} reveal={drawnNow} />
      <figcaption role={drawnNow ? 'status' : undefined}>
        {drawnNow && <strong>{t('plate.drawn_now')}</strong>}
        <span>{statusLine(committee, t)}</span>
        {rounds.length > 0 && <Link to={`/c/${committee.id}/draw`}>{t('draw.see')}</Link>}
      </figcaption>
    </figure>
  );
}

function DeleteCommittee({ committee }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const remove = useChange(() => api(`/committees/${committee.id}`, { method: 'DELETE' }), { onSuccess: () => navigate('/home') });
  return (
    <ConfirmButton
      label={t('delete.button')}
      title={t('delete.title', { name: committee.name })}
      text={t('delete.text')}
      action={remove}
    />
  );
}

function Committee({ committee }) {
  const { t } = useI18n();
  const [picked, setPicked] = useState(null);
  const { status, rounds, currentRound } = committee;
  const drawn = rounds.length > 0;
  const selected = picked ?? currentRound;
  const Panels = { forming: Forming, sealed: Sealed }[status] ?? Running;
  return (
    <div className="committee">
      <header>
        <p className="muted"><Link to="/home">{t('nav.home')}</Link></p>
        <h1>{committee.name}</h1>
        <p>
          {t('committee.terms', {
            amount: money(committee.amount), seats: committee.seats, pot: money(committee.pot), date: formatDate(committee.startDate),
          })}
        </p>
      </header>
      <div className="committee-top">
        <PlateSummary committee={committee} />
        <div className="panels"><Panels committee={committee} /></div>
      </div>
      {drawn ? (
        <>
          <MonthDetail key={selected} committee={committee} round={rounds[selected - 1]} />
          <MonthsTable committee={committee} selected={selected} onSelect={setPicked} />
        </>
      ) : <People committee={committee} />}
      <History committee={committee} />
      {committee.role.organizer && !drawn && <DeleteCommittee committee={committee} />}
    </div>
  );
}

export function CommitteePage() {
  const { id } = useParams();
  const { data: me } = useMe();
  const query = useCommittee(id);
  // In the demo, the person you switch to may not belong to the committee you were looking at.
  if (query.error?.code === 'NOT_FOUND' && me?.demo) return <Navigate to="/home" replace />;
  if (query.error?.code === 'NOT_FOUND') return <Navigate to="/not-found" replace />;
  return <Loaded query={query}>{(committee) => <Committee committee={committee} />}</Loaded>;
}
