import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Navigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useChange, useMe } from '../api/hooks.js';
import { Button, ErrorText, Field } from '../components/ui.jsx';
import { useI18n } from '../i18n/index.jsx';

function NameForm({ me }) {
  const { t } = useI18n();
  const queries = useQueryClient();
  const [name, setName] = useState(me.name);
  const save = useChange(() => api('/auth/me', { method: 'PATCH', body: { name } }), {
    onSuccess: ({ user }) => queries.setQueryData(['me'], user),
  });
  return (
    <form onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <Field label={t('field.name')} hint={t('auth.name_hint')}>
        {(props) => <input {...props} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} maxLength={60} />}
      </Field>
      <ErrorText error={save.error} />
      {save.isSuccess && <p className="good-text" role="status">{t('account.saved')}</p>}
      <Button type="submit" busy={save.isPending}>{t('account.save_name')}</Button>
    </form>
  );
}

function PasswordForm() {
  const { t } = useI18n();
  const empty = { current: '', next: '' };
  const [form, setForm] = useState(empty);
  const save = useChange(() => api('/auth/password', { method: 'POST', body: form }), { onSuccess: () => setForm(empty) });
  const input = (name) => ({
    type: 'password', required: true, maxLength: 128, value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }),
  });
  return (
    <form onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <Field label={t('field.current')}>
        {(props) => <input {...props} {...input('current')} autoComplete="current-password" />}
      </Field>
      <Field label={t('field.next')} hint={t('auth.password_hint')}>
        {(props) => <input {...props} {...input('next')} minLength={8} autoComplete="new-password" />}
      </Field>
      <ErrorText error={save.error} />
      {save.isSuccess && <p className="good-text" role="status">{t('account.password_changed')}</p>}
      <Button type="submit" busy={save.isPending}>{t('account.change_password')}</Button>
    </form>
  );
}

export function AccountPage() {
  const { t } = useI18n();
  const { data: me } = useMe();
  if (me.demo) return <Navigate to="/home" replace />;
  return (
    <div className="narrow">
      <h1>{t('nav.account')}</h1>
      <p className="muted">{me.email}</p>
      <NameForm me={me} />
      <h2>{t('account.password_title')}</h2>
      <PasswordForm />
    </div>
  );
}
