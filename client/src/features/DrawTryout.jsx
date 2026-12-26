import { useEffect, useState } from 'react';
import { MAX_NUMBER, drawOrder } from '../../../shared/draw.js';
import { useI18n } from '../i18n/index.jsx';

const PEOPLE = ['Ayesha', 'Bilal', 'Sana', 'Usman', 'Hira'];
const SECRET = '5e1f0c7ad2b94e6c8f3a1b7d9e0c2a4f5e1f0c7ad2b94e6c8f3a1b7d9e0c2a4f';

// The real draw on the front page: change one number and the whole order changes.
export function DrawTryout() {
  const { t } = useI18n();
  const [numbers, setNumbers] = useState(['786', '14', '92110', '7', '500000']);
  const [order, setOrder] = useState([]);

  useEffect(() => {
    let current = true;
    const entries = PEOPLE.map((memberId, i) => ({ memberId, number: numbers[i] === '' ? null : Number(numbers[i]) }));
    drawOrder({ committeeId: 'tryout', secret: SECRET, entries }).then((result) => { if (current) setOrder(result); });
    return () => { current = false; };
  }, [numbers]);

  const change = (index, value) => {
    const digits = value.replace(/\D/g, '').slice(0, String(MAX_NUMBER).length);
    setNumbers((all) => all.map((n, i) => (i === index ? digits : n)));
  };

  return (
    <div className="tryout">
      <fieldset>
        <legend>{t('tryout.numbers')}</legend>
        {PEOPLE.map((name, index) => (
          <label key={name}>
            <span>{name}</span>
            <input inputMode="numeric" value={numbers[index]} onChange={(event) => change(index, event.target.value)} />
          </label>
        ))}
      </fieldset>
      <div>
        <h3>{t('tryout.order')}</h3>
        <ol aria-live="polite">
          {order.map((name) => <li key={name}>{name}</li>)}
        </ol>
      </div>
    </div>
  );
}
