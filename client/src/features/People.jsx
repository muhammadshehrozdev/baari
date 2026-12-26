import { Check } from 'lucide-react';
import { api } from '../api/client.js';
import { useChange } from '../api/hooks.js';
import { ConfirmButton } from '../components/ui.jsx';
import { useI18n } from '../i18n/index.jsx';

function RemoveButton({ committee, member }) {
  const { t } = useI18n();
  const leaving = member.id === committee.viewerId;
  const remove = useChange(() => api(`/committees/${committee.id}/members/${member.id}`, { method: 'DELETE' }));
  return (
    <ConfirmButton
      kind="quiet small"
      label={t(leaving ? 'people.leave' : 'people.remove')}
      about={member.name}
      title={leaving ? t('people.leave_title') : t('people.remove_title', { name: member.name })}
      text={t(leaving ? 'people.leave_text' : 'people.remove_text')}
      action={remove}
    />
  );
}

export function People({ committee }) {
  const { t } = useI18n();
  const { organizer, role, viewerId, status } = committee;
  return (
    <section>
      <h2>{t('people.title')}</h2>
      <ul className="rows">
        {committee.members.map((member) => (
          <li key={member.id}>
            <span>
              <strong>{member.name}{member.id === viewerId && <em> ({t('common.you')})</em>}</strong>
              {member.id === organizer.id && <small>{t('people.organizer')}</small>}
            </span>
            {status === 'sealed' && (
              <span className={`status ${member.gaveNumber ? 'confirmed' : 'due'}`}>
                {member.gaveNumber && <Check aria-hidden />}
                {t(member.gaveNumber ? 'people.number_in' : 'people.number_missing')}
              </span>
            )}
            {status === 'forming' && (role.organizer || member.id === viewerId) && (
              <span className="actions"><RemoveButton committee={committee} member={member} /></span>
            )}
          </li>
        ))}
      </ul>
      {!committee.members.some((m) => m.id === organizer.id) && (
        <p className="muted">{t('people.run_by', { organizer: organizer.name })}</p>
      )}
    </section>
  );
}
