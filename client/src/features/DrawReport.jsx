import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { verifyDraw } from '../../../shared/draw.js';
import { Loading } from '../components/ui.jsx';
import { useI18n } from '../i18n/index.jsx';
import { formatMoment } from '../lib/format.js';
import { Code } from './Sealed.jsx';

function CheckLine({ passed, children }) {
  const { t } = useI18n();
  return (
    <li className={passed ? 'passed' : 'failed'}>
      {passed ? <Check aria-hidden /> : <X aria-hidden />}
      <span><span className="visually-hidden">{t(passed ? 'check.passed' : 'check.failed')} </span>{children}</span>
    </li>
  );
}

// Repeats the whole draw on this device and compares. The server is not asked for anything here.
export function DrawReport({ record, seenSeal }) {
  const { t } = useI18n();
  const [checked, setChecked] = useState(null);
  useEffect(() => {
    let current = true;
    verifyDraw(record).then((result) => { if (current) setChecked({ record, result }); });
    return () => { current = false; };
  }, [record]);
  // Never show the answer for one record next to another.
  if (checked?.record !== record) return <Loading />;
  const { result } = checked;

  const people = new Map(record.entries.map((entry) => [entry.memberId, entry]));
  const nameOf = (id) => people.get(id)?.name || id;
  const sealSeen = seenSeal ? seenSeal === record.seal : null;
  const fair = result.ok && sealSeen !== false;
  return (
    <>
      <section className={`panel ${fair ? 'good' : 'bad'}`} role="status">
        <h2>{t(fair ? 'check.fair' : 'check.unfair')}</h2>
        <ul className="checks">
          <CheckLine passed={result.checks.seal}>{t('check.seal')}</CheckLine>
          <CheckLine passed={result.checks.members}>{t('check.members')}</CheckLine>
          <CheckLine passed={result.checks.order}>{t('check.order')}</CheckLine>
          {sealSeen !== null && <CheckLine passed={sealSeen}>{t('check.seen')}</CheckLine>}
        </ul>
        <p>{t('check.on_device')}</p>
      </section>
      <section>
        <h2>{t('check.turns')}</h2>
        <div className="table-scroll" tabIndex={0} role="group" aria-label={t('check.turns')}>
          <table className="turns">
            <thead>
              <tr><th scope="col">{t('check.month')}</th><th scope="col">{t('months.person')}</th><th scope="col">{t('check.number')}</th></tr>
            </thead>
            <tbody>
              {record.order.map((id, index) => (
                <tr key={`${id}${index}`}>
                  <td>{index + 1}</td>
                  <th scope="row">{nameOf(id)}</th>
                  <td>{people.get(id)?.number ?? t('check.no_number')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{t('check.codes')}</h2>
        <h3>{t('check.seal_label')}</h3>
        <Code value={record.seal} />
        <h3>{t('check.secret_label')}</h3>
        <Code value={record.secret} />
        {record.sealedAt && record.drawnAt && (
          <p className="muted">{t('check.times', { sealed: formatMoment(record.sealedAt), drawn: formatMoment(record.drawnAt) })}</p>
        )}
      </section>
    </>
  );
}
