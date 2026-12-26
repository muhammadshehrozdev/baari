import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';

export function NotFound() {
  const { t } = useI18n();
  return (
    <div className="narrow">
      <h1>{t('not_found.title')}</h1>
      <p>{t('not_found.text')}</p>
      <Link className="button primary" to="/home">{t('not_found.home')}</Link>
    </div>
  );
}
