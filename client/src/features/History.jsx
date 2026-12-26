import { useActivity } from '../api/hooks.js';
import { Loaded } from '../components/ui.jsx';
import { useI18n } from '../i18n/index.jsx';
import { formatMoment } from '../lib/format.js';

export function History({ committee }) {
  const { t } = useI18n();
  const query = useActivity(committee.id);
  return (
    <details className="history">
      <summary><h2>{t('history.title')}</h2></summary>
      <p className="muted">{t('history.text')}</p>
      <Loaded query={query} part>
        {(lines) => (
          <ol>
            {lines.map((line) => (
              <li key={line.id}>
                <time dateTime={line.at}>{formatMoment(line.at)}</time>
                <span>{t(`history.${line.type}`, { actor: line.actor, subject: line.subject, month: line.round })}</span>
              </li>
            ))}
          </ol>
        )}
      </Loaded>
    </details>
  );
}
