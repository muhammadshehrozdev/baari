import { useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Languages, Moon, Sun } from 'lucide-react';
import { api } from '../api/client.js';
import { useDemoPeople, useMe, useSessionChange } from '../api/hooks.js';
import { LANGUAGES, useI18n } from '../i18n/index.jsx';
import { useTheme } from '../lib/theme.js';

function LanguageButton({ me }) {
  const { language, setLanguage, t } = useI18n();
  const other = language === 'en' ? 'ur' : 'en';
  const change = () => {
    setLanguage(other);
    if (me) api('/auth/me', { method: 'PATCH', body: { language: other } }).catch(() => {});
  };
  return (
    <button type="button" className="icon-button with-text" onClick={change} aria-label={t('nav.change_language', { language: LANGUAGES[other] })}>
      <Languages aria-hidden />
      <span>{LANGUAGES[other]}</span>
    </button>
  );
}

function ThemeButton() {
  const { t } = useI18n();
  const [theme, toggle] = useTheme();
  return (
    <button type="button" className="icon-button" onClick={toggle} aria-label={t(theme === 'dark' ? 'nav.light' : 'nav.dark')}>
      {theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
    </button>
  );
}

function DemoBar({ me }) {
  const { t } = useI18n();
  const people = useDemoPeople(true);
  const change = useSessionChange((personId) => api('/demo/switch', { method: 'POST', body: { personId } }));
  return (
    <section className="demo-bar" aria-label="Demo">
      <label>
        <span>{t('demo.you_are')}</span>
        <select value={me.id} disabled={change.isPending} onChange={(event) => change.mutate(event.target.value)}>
          {(people.data ?? [me]).map((person, index) => (
            <option key={person.id} value={person.id}>
              {person.name}{people.data && index === 0 ? ` (${t('demo.organizer')})` : ''}
            </option>
          ))}
        </select>
      </label>
      <p>{t('demo.note')}</p>
    </section>
  );
}

function AccountLinks({ me }) {
  const { t } = useI18n();
  const logout = useMutation({
    mutationFn: () => api('/auth/logout', { method: 'POST' }),
    // A fresh page, so nothing of this person stays in the memory of the browser.
    onSuccess: () => window.location.assign('/'),
  });
  if (!me) {
    return (
      <>
        <NavLink to="/login">{t('nav.login')}</NavLink>
        <NavLink to="/register" className="button primary small">{t('nav.register')}</NavLink>
      </>
    );
  }
  return (
    <>
      <NavLink to="/home">{t('nav.home')}</NavLink>
      {!me.demo && <NavLink to="/account">{t('nav.account')}</NavLink>}
      <button type="button" className="link" onClick={() => logout.mutate()}>{t(me.demo ? 'demo.leave' : 'nav.logout')}</button>
    </>
  );
}

export function Layout() {
  const { t, language, setLanguage } = useI18n();
  const { data: me } = useMe();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  // The language saved in the account wins on a new device. The demo keeps what the visitor chose.
  const saved = me && !me.demo ? me.language : null;
  useEffect(() => { if (saved) setLanguage(saved); }, [saved, setLanguage]);

  return (
    <div className="site" data-language={language}>
      <a className="skip-link" href="#main">{t('nav.skip')}</a>
      <header className="site-header">
        <Link to={me ? '/home' : '/'} className="brand">
          <img src="/icon.svg" alt="" width="34" height="34" />
          <span>Baari</span>
        </Link>
        <nav aria-label={t('nav.label')}>
          <AccountLinks me={me} />
        </nav>
        <div className="site-tools">
          <LanguageButton me={me} />
          <ThemeButton />
        </div>
      </header>
      {me?.demo && <DemoBar me={me} />}
      <main id="main" tabIndex={-1}><Outlet /></main>
      <footer className="site-footer">
        <p>{t('footer.money')}</p>
        <p>
          <Link to="/check">{t('nav.check')}</Link>
          <span>{t('footer.by')} <a href="https://github.com/muhammadshehrozdev">Muhammad Shehroz</a></span>
        </p>
      </footer>
    </div>
  );
}
