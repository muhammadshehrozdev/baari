import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useMe } from '../api/hooks.js';
import { DemoButtons } from '../components/Demo.jsx';
import { Plate } from '../components/Plate.jsx';
import { DrawTryout } from '../features/DrawTryout.jsx';
import { useI18n } from '../i18n/index.jsx';
import { money } from '../lib/format.js';

const PEOPLE = ['Hira Javed', 'Usman Tariq', 'Ayesha Khan', 'Zain Abbas', 'Bilal Ahmed', 'Nadia Iqbal', 'Sana Malik', 'Farhan Sheikh'];
const MONTH_MS = 1800;

// Shows a whole committee in a few seconds: each month one more petal has had its turn.
function MovingPlate() {
  const { t } = useI18n();
  const [month, setMonth] = useState(3);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => setMonth((m) => (m + 1) % PEOPLE.length), MONTH_MS);
    return () => clearInterval(timer);
  }, []);
  const petals = PEOPLE.map((name, i) => ({ key: name, name, state: i < month ? 'done' : i === month ? 'now' : 'later' }));
  return (
    <figure className="hero-plate">
      <Plate petals={petals} label={t('landing.plate_label')} title={money(80000)} subtitle={t('plate.month', { month: month + 1 })} />
      <figcaption>{t('landing.plate_caption', { name: PEOPLE[month], month: month + 1 })}</figcaption>
    </figure>
  );
}

export function Landing() {
  const { t } = useI18n();
  const { data: me } = useMe();
  if (me) return <Navigate to="/home" replace />;
  return (
    <div className="landing">
      <section className="hero">
        <div>
          <h1>{t('landing.title')}</h1>
          <p className="lead">{t('landing.lead')}</p>
          <DemoButtons />
          <p>{t('landing.have_group')} <Link to="/register">{t('landing.create_account')}</Link></p>
        </div>
        <MovingPlate />
      </section>

      <section className="split">
        <div>
          <h2>{t('landing.draw_title')}</h2>
          <ol className="steps">
            {['seal', 'numbers', 'open'].map((step) => (
              <li key={step}>
                <h3>{t(`landing.step_${step}`)}</h3>
                <p>{t(`landing.step_${step}_text`)}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="panel">
          <h3>{t('tryout.title')}</h3>
          <p>{t('tryout.text')}</p>
          <DrawTryout />
        </div>
      </section>

      <section className="sides">
        {['organizer', 'member', 'never'].map((side) => (
          <div key={side}>
            <h2>{t(`landing.${side}_title`)}</h2>
            <ul>
              {[1, 2, 3, 4].map((line) => <li key={line}>{t(`landing.${side}_${line}`)}</li>)}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
