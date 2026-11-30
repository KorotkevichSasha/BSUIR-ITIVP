import Chat from "./components/Chat.jsx";
import { useCallback, useEffect, useState } from 'react';
import PostList from './components/PostList.jsx';
import AuthForm from './components/AuthForm.jsx';
import { clearToken, fetchProfile, readToken } from './api.js';

const standaloneChat = import.meta.env.MODE === 'chat';
const readVerificationToken = () => new URLSearchParams(window.location.hash.slice(1)).get('verify') || '';

export default function App() {
  const [token, setToken] = useState(readToken);
  const [verificationToken, setVerificationToken] = useState(readVerificationToken);
  const [notice, setNotice] = useState('');
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState('');
  const logout = useCallback((message = '') => {
    clearToken();
    setToken('');
    setNotice(message);
    setProfile(null);
    setProfileError('');
  }, []);
  const onUnauthorized = useCallback(() => logout('Сессия истекла. Войдите повторно.'), [logout]);

  useEffect(() => {
    const update = () => setVerificationToken(readVerificationToken());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  useEffect(() => {
    if (!token || standaloneChat) return;
    const controller = new AbortController();
    fetchProfile(controller.signal).then(user => {
      if (!controller.signal.aborted) setProfile(user);
    }).catch(error => {
      if (controller.signal.aborted) return;
      if (error.status === 401) onUnauthorized();
      else setProfileError('Не удалось загрузить профиль. Обновите страницу.');
    });
    return () => controller.abort();
  }, [token, onUnauthorized]);

  const accountName = profile?.name || profile?.email?.split('@')[0].slice(0, 24) || '';

  if (standaloneChat) return <Chat />;
  if (window.location.pathname === '/chat') {
    if (token && !profile) {
      return <main><p role="status">{profileError || 'Загружаем профиль…'}</p><a href="/">← К публикациям</a></main>;
    }
    return <Chat showBackLink accountName={accountName} />;
  }
  return (
    <>
      <header className="site-header">
        <a className="brand" href="/"><span className="brand-mark" aria-hidden="true">▶</span> GAME<span>MEDIA</span></a>
        <span className="header-note">Скриншоты и видео из игр</span>
        <a className="chat-nav-link" href="/chat">Чат игроков</a>
      </header>
      <main id="main">
        {token && !verificationToken ? <PostList accountName={accountName} onLogout={logout} onUnauthorized={onUnauthorized} />
          : <AuthForm onAuthenticated={nextToken => {
              setProfile(null);
              setProfileError('');
              setNotice('');
              setToken(nextToken);
            }} notice={notice} verificationToken={verificationToken} onDismissVerification={() => setVerificationToken('')} />}
      </main>
      <footer>Game Media · Короткевич А. Г.</footer>
    </>
  );
}
