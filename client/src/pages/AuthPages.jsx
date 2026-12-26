import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useMe, useSessionChange } from '../api/hooks.js';
import { DemoButtons } from '../components/Demo.jsx';
import { Button, ErrorText, Field } from '../components/ui.jsx';
import { useI18n } from '../i18n/index.jsx';
import { safeNext } from '../lib/share.js';

function AuthPage({ mode }) {
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { data: me } = useMe();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const next = safeNext(params.get('next'));
  const registering = mode === 'register';
  const send = useSessionChange(
    () => api(`/auth/${mode}`, {
      method: 'POST',
      body: registering ? { ...form, language } : { email: form.email, password: form.password },
    }),
    { onSuccess: () => navigate(next, { replace: true }) },
  );
  if (me && !me.demo && !send.isPending) return <Navigate to={next} replace />;

  const input = (name) => ({
    name, value: form[name], required: true, onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  });
  const other = registering ? 'login' : 'register';
  const query = params.get('next') ? `?next=${encodeURIComponent(next)}` : '';

  return (
    <div className="narrow">
      <h1>{t(`auth.${mode}_title`)}</h1>
      <form onSubmit={(event) => { event.preventDefault(); send.mutate(); }}>
        {registering && (
          <Field label={t('field.name')} hint={t('auth.name_hint')}>
            {(props) => <input {...props} {...input('name')} autoComplete="name" minLength={2} maxLength={60} />}
          </Field>
        )}
        <Field label={t('field.email')}>
          {(props) => <input {...props} {...input('email')} type="email" autoComplete="email" maxLength={200} />}
        </Field>
        <Field label={t('field.password')} hint={registering ? t('auth.password_hint') : undefined}>
          {(props) => (
            <input
              {...props}
              {...input('password')}
              type="password"
              minLength={registering ? 8 : undefined}
              maxLength={128}
              autoComplete={registering ? 'new-password' : 'current-password'}
            />
          )}
        </Field>
        <ErrorText error={send.error} />
        <Button type="submit" busy={send.isPending}>{t(`auth.${mode}`)}</Button>
      </form>
      <p>{t(`auth.${other}_instead`)} <Link to={`/${other}${query}`}>{t(`auth.${other}`)}</Link></p>
      {!me && (
        <aside className="panel">
          <h2>{t('auth.just_looking')}</h2>
          <DemoButtons />
        </aside>
      )}
    </div>
  );
}

export const Login = () => <AuthPage key="login" mode="login" />;
export const Register = () => <AuthPage key="register" mode="register" />;
