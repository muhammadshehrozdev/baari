import { useEffect, useRef } from 'react';
import { PaymentStatus } from '../components/PaymentStatus.jsx';
import { useI18n } from '../i18n/index.jsx';
import { firstName, formatMonth } from '../lib/format.js';

// Every payment of the whole committee on one page: a row for each person, a column for each month.
export function MonthsTable({ committee, selected, onSelect }) {
  const { t } = useI18n();
  const scroller = useRef(null);
  // On a phone only a few months fit, so start at the one that matters.
  useEffect(() => {
    const box = scroller.current;
    const column = box.querySelector('[aria-pressed="true"]')?.closest('th');
    if (column) box.scrollLeft = column.offsetLeft - box.clientWidth / 2;
  }, []);
  const people = [...committee.members].sort((a, b) => a.turn - b.turn);
  return (
    <section aria-label={t('months.title')}>
      <h2>{t('months.title')}</h2>
      <p className="muted">{t('months.text')}</p>
      {/* Focusable, so the table can be scrolled sideways with the keyboard. */}
      <div className="table-scroll" ref={scroller} tabIndex={0} role="group" aria-label={t('months.title')}>
        <table>
          <thead>
            <tr>
              <th scope="col">{t('months.person')}</th>
              {committee.rounds.map((round) => (
                <th key={round.round} scope="col">
                  <button type="button" aria-pressed={round.round === selected} onClick={() => onSelect(round.round)}>
                    <span>{round.round}</span>
                    <small>{formatMonth(round.dueDate)}</small>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {people.map((person) => (
              <tr key={person.id}>
                <th scope="row">{firstName(person.name)}</th>
                {committee.rounds.map((round) => (
                  <td key={round.round} className={round.recipientId === person.id ? 'own-turn' : undefined}>
                    <PaymentStatus payment={round.payments[person.id]} round={round} iconOnly />
                    {round.recipientId === person.id && <span className="visually-hidden">{t('months.their_turn')}</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
