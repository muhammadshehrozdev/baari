import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useMe } from './api/hooks.js';
import { Layout } from './components/Layout.jsx';
import { Loaded } from './components/ui.jsx';
import { I18nProvider } from './i18n/index.jsx';
import { AccountPage } from './pages/AccountPage.jsx';
import { Login, Register } from './pages/AuthPages.jsx';
import { CommitteePage } from './pages/CommitteePage.jsx';
import { CheckPage, DrawPage } from './pages/DrawPages.jsx';
import { Home } from './pages/Home.jsx';
import { InvitePage } from './pages/InvitePage.jsx';
import { Landing } from './pages/Landing.jsx';
import { NewCommittee } from './pages/NewCommittee.jsx';
import { NotFound } from './components/NotFound.jsx';

// Mistakes such as "not found" stay mistakes, so only failures of the connection are tried again.
const canRetry = (count, error) => count < 2 && ['OFFLINE', 'SERVER_ERROR', 'DATABASE_DOWN'].includes(error.code);

function createQueries() {
  const queries = new QueryClient({
    defaultOptions: { queries: { retry: canRetry, staleTime: 2000 } },
    queryCache: new QueryCache({
      // The session has ended: forget the person, and the pages ask for a login again.
      onError: (error) => { if (error.code === 'LOGIN_REQUIRED') queries.setQueryData(['me'], null); },
    }),
  });
  return queries;
}

function MembersOnly() {
  const query = useMe();
  const { pathname } = useLocation();
  return (
    <Loaded query={query}>
      {(me) => (me ? <Outlet /> : <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />)}
    </Loaded>
  );
}

export function App() {
  const [queries] = useState(createQueries);
  return (
    <QueryClientProvider client={queries}>
      <I18nProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Landing />} />
              <Route path="login" element={<Login />} />
              <Route path="register" element={<Register />} />
              <Route path="join/:code" element={<InvitePage />} />
              <Route path="check" element={<CheckPage />} />
              <Route element={<MembersOnly />}>
                <Route path="home" element={<Home />} />
                <Route path="new" element={<NewCommittee />} />
                <Route path="account" element={<AccountPage />} />
                <Route path="c/:id" element={<CommitteePage />} />
                <Route path="c/:id/draw" element={<DrawPage />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </I18nProvider>
    </QueryClientProvider>
  );
}
