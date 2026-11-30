import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Gamepad2, MessageCircle } from 'lucide-react';
import Chat from './features/chat/Chat.jsx';
import PostList from './features/posts/PostList.jsx';
import AuthForm from './features/auth/AuthForm.jsx';
import { clearToken, exchangeGoogle, fetchProfile, readToken, saveToken } from './lib/api.js';

const readVerificationToken = () => new URLSearchParams(window.location.hash.slice(1)).get('verify') || '';

export default function App() {
  const [token, setToken] = useState(readToken);
  const [verificationToken, setVerificationToken] = useState(readVerificationToken);
  const [notice, setNotice] = useState('');
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState('');
  const [googleStatus, setGoogleStatus] = useState(() => new URLSearchParams(location.search).get('google'));
  const googleHandled = useRef(false);
  const logout = useCallback((message = '') => {
    clearToken();
    setToken('');
    setNotice(message);
    setProfile(null);
    setProfileError('');
  }, []);
  const onUnauthorized = useCallback(() => logout('Сессия истекла. Войдите повторно.'), [logout]);
  const onAuthenticated = useCallback(nextToken => {
    setProfile(null);
    setProfileError('');
    setNotice('');
    setToken(nextToken);
  }, []);

  useEffect(() => {
    if (!googleStatus || googleHandled.current) return;
    googleHandled.current = true;
    async function finish() {
      try {
        if (googleStatus !== 'ok') throw new Error('Не удалось войти через Google. Попробуй снова или войди по паролю.');
        const { token } = await exchangeGoogle();
        saveToken(token);
        onAuthenticated(token);
      } catch (error) {
        setNotice(error.message);
      } finally {
        const url = new URL(location.href);
        url.searchParams.delete('google');
        history.replaceState(null, '', url);
        setGoogleStatus(null);
      }
    }
    finish();
  }, [googleStatus, onAuthenticated]);

  useEffect(() => {
    const update = () => setVerificationToken(readVerificationToken());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  useEffect(() => {
    if (!token) return;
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

  if (window.location.pathname === '/chat') {
    if (token && !profile) {
      return <main><p role="status">{profileError || 'Загружаем профиль…'}</p><a className="chat-back-link icon-link" href="/"><ArrowLeft size={16} aria-hidden="true" /> К публикациям</a></main>;
    }
    if (token) return <Chat accountName={accountName} token={token} onUnauthorized={onUnauthorized} />;
  }
  return (
    <>
      <header className="site-header">
        <a className="brand" href="/"><span className="brand-mark"><Gamepad2 size={20} aria-hidden="true" /></span> GAME<span>MEDIA</span></a>
        <span className="header-note">Скриншоты и видео из игр</span>
        {profile && <a className="chat-nav-link icon-link" href="/chat"><MessageCircle size={16} aria-hidden="true" /> Чат игроков</a>}
      </header>
      <main id="main">
        {googleStatus === 'ok' ? <p role="status">Завершаем вход через Google…</p>
          : token && !verificationToken ? <PostList accountName={accountName} onLogout={logout} onUnauthorized={onUnauthorized} />
          : <AuthForm onAuthenticated={onAuthenticated} notice={notice || (window.location.pathname === '/chat' ? 'Войди, чтобы открыть чат игроков.' : '')} verificationToken={verificationToken} onDismissVerification={() => setVerificationToken('')} />}
      </main>
      <footer>Game Media · Короткевич А. Г.</footer>
    </>
  );
}
