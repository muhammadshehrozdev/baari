import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useSessionChange } from '../api/hooks.js';
import { useI18n } from '../i18n/index.jsx';
import { Button, ErrorText } from './ui.jsx';

export function DemoButtons() {
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const start = useSessionChange(
    (role) => api('/demo', { method: 'POST', body: { role, language } }),
    { onSuccess: () => navigate('/home') },
  );
  return (
    <div className="demo-buttons">
      <div className="actions">
        {['organizer', 'member'].map((role) => (
          <Button
            key={role}
            kind={role === 'organizer' ? 'primary' : 'secondary'}
            busy={start.isPending && start.variables === role}
            disabled={start.isPending}
            onClick={() => start.mutate(role)}
          >
            {t(`demo.start_${role}`)}
          </Button>
        ))}
      </div>
      <p className="hint">{t('demo.promise')}</p>
      <ErrorText error={start.error} />
    </div>
  );
}
