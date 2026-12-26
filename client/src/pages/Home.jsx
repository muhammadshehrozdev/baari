import { Link } from 'react-router-dom';
import { ChevronRight, Plus } from 'lucide-react';
import { useCommittees, useMe } from '../api/hooks.js';
import { Plate } from '../components/Plate.jsx';
import { Loaded } from '../components/ui.jsx';
import { useI18n } from '../i18n/index.jsx';
import { firstName, formatDate, money } from '../lib/format.js';
import { petalsOf } from '../lib/plate.js';
import { statusLine } from '../features/statusLine.js';

function Todo({ todo }) {
  const { t } = useI18n();
  const values = { ...todo, date: todo.dueDate && formatDate(todo.dueDate) };
  return (
    <li>
      <Link to={`/c/${todo.committeeId}`} className={todo.overdue ? 'overdue' : undefined}>
        <span>
          <strong>{t(`todo.${todo.type}`, values)}</strong>
          <small>
            {todo.committeeName}
            {todo.dueDate && ` · ${t(todo.overdue ? 'todo.was_due' : 'todo.due', values)}`}
          </small>
        </span>
        <ChevronRight aria-hidden />
      </Link>
    </li>
  );
}

function CommitteeCard({ committee }) {
  const { t } = useI18n();
  return (
    <li>
      <Link to={`/c/${committee.id}`} className="committee-card">
        <Plate petals={petalsOf(committee)} label="" size="small" />
        <span>
          <strong>{committee.name}</strong>
          <span>{t('committee.terms_short', { amount: money(committee.amount), seats: committee.seats })}</span>
          <span className="muted">{statusLine(committee, t)}</span>
        </span>
      </Link>
    </li>
  );
}

export function Home() {
  const { t } = useI18n();
  const { data: me } = useMe();
  const query = useCommittees();
  return (
    <Loaded query={query}>
      {({ committees, waiting, todos }) => (
        <div className="home">
          <section>
            <h1>{t('home.hello', { name: firstName(me.name) })}</h1>
            {todos.length > 0 && (
              <>
                <h2>{t('home.todo', { count: todos.length })}</h2>
                <ul className="todo-list">
                  {todos.map((todo) => <Todo key={`${todo.committeeId}${todo.type}${todo.round}`} todo={todo} />)}
                </ul>
              </>
            )}
            {todos.length === 0 && committees.length > 0 && <p className="lead">{t('home.nothing_to_do')}</p>}
          </section>
          <section>
            <div className="section-head">
              <h2>{t('home.committees')}</h2>
              <Link to="/new" className="button secondary"><Plus aria-hidden />{t('home.new')}</Link>
            </div>
            {committees.length === 0 && <p className="notice">{t('home.empty')}</p>}
            <ul className="committee-list">
              {committees.map((committee) => <CommitteeCard key={committee.id} committee={committee} />)}
            </ul>
            {waiting.map((w) => (
              <p key={w.id} className="notice">{t('home.waiting', { committee: w.name, organizer: w.organizer })}</p>
            ))}
          </section>
        </div>
      )}
    </Loaded>
  );
}
