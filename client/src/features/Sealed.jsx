import { useState } from 'react';
import { Dices } from 'lucide-react';
import { MAX_NUMBER } from '../../../shared/draw.js';
import { api } from '../api/client.js';
import { useChange } from '../api/hooks.js';
import { Button, ConfirmButton, ErrorText, Field } from '../components/ui.jsx';
import { useI18n } from '../i18n/index.jsx';
import { codeGroups, firstName, formatMoment } from '../lib/format.js';
import { rememberSeal } from '../lib/storage.js';

export function Code({ value }) {
  return <code className="code">{codeGroups(value).map((group, i) => <span key={i}>{group}</span>)}</code>;
}

const randomNumber = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % (MAX_NUMBER + 1));

function NumberPanel({ committee }) {
  const { t } = useI18n();
  const { myNumber, seal } = committee.draw;
  const [value, setValue] = useState('');
  const [editing, setEditing] = useState(false);
  const send = useChange(
    () => api(`/committees/${committee.id}/number`, { method: 'PUT', body: { number: Number(value) } }),
    {
      onSuccess: () => {
        rememberSeal(committee.id, committee.viewerId, seal);
        setEditing(false);
      },
    },
  );

  if (myNumber !== null && !editing) {
    return (
      <section className="panel">
        <h2>{t('sealed.my_number', { number: myNumber })}</h2>
        <p>{t('sealed.my_number_text')}</p>
        <Button kind="quiet" onClick={() => { setValue(String(myNumber)); setEditing(true); }}>{t('sealed.change')}</Button>
      </section>
    );
  }
  return (
    <section className="panel attention">
      <h2>{t('sealed.number_title')}</h2>
      <form onSubmit={(event) => { event.preventDefault(); send.mutate(); }}>
        <Field label={t('sealed.number_label')} hint={t('sealed.number_hint')}>
          {(props) => (
            <input
              {...props}
              className="number-input"
              inputMode="numeric"
              autoComplete="off"
              required
              value={value}
              onChange={(event) => setValue(event.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          )}
        </Field>
        <ErrorText error={send.error} />
        <div className="actions">
          <Button type="submit" busy={send.isPending} disabled={value === ''}>{t('sealed.give')}</Button>
          <Button kind="secondary" onClick={() => setValue(randomNumber())}><Dices aria-hidden />{t('sealed.random')}</Button>
        </div>
      </form>
    </section>
  );
}

function DrawPanel({ committee }) {
  const { t } = useI18n();
  const missing = committee.members.filter((m) => !m.gaveNumber);
  const { openWithoutAllAt } = committee.draw;
  // The server decides; this only says in advance what it will answer.
  const waited = new Date() >= new Date(openWithoutAllAt);
  const draw = useChange(() => api(`/committees/${committee.id}/draw`, { method: 'POST' }));
  const unseal = useChange(() => api(`/committees/${committee.id}/seal`, { method: 'DELETE' }));
  const ready = missing.length === 0 || waited;
  const names = missing.map((m) => firstName(m.name)).join(', ');

  return (
    <section className={`panel ${ready && committee.role.organizer ? 'attention' : ''}`}>
      <h2>{t('sealed.progress', { given: committee.seats - missing.length, seats: committee.seats })}</h2>
      {missing.length > 0 && <p>{t('sealed.missing', { names })}</p>}
      {committee.role.organizer ? (
        <>
          {missing.length > 0 && (
            <p>{waited ? t('sealed.open_without', { names }) : t('sealed.open_later', { time: formatMoment(openWithoutAllAt) })}</p>
          )}
          <ErrorText error={draw.error} />
          <div className="actions">
            <Button busy={draw.isPending} disabled={!ready} onClick={() => draw.mutate()}>{t('sealed.draw')}</Button>
            <ConfirmButton label={t('sealed.unseal')} title={t('sealed.unseal')} text={t('sealed.unseal_text')} action={unseal} />
          </div>
        </>
      ) : <p>{t('sealed.organizer_draws', { organizer: committee.organizer.name })}</p>}
    </section>
  );
}

export function Sealed({ committee }) {
  const { t } = useI18n();
  return (
    <>
      {committee.role.member && <NumberPanel committee={committee} />}
      <DrawPanel committee={committee} />
      <section className="panel">
        <h2>{t('sealed.code_title')}</h2>
        <Code value={committee.draw.seal} />
        <p>{t('sealed.code_text', { time: formatMoment(committee.draw.sealedAt) })}</p>
      </section>
    </>
  );
}
