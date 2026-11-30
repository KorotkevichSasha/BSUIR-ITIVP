import { useEffect, useState } from 'react';
import { ArrowUpRight, Eye, EyeOff } from 'lucide-react';
import { fetchAuthOptions, login, register, registerUsername, saveToken, verifyEmail } from '../../lib/api.js';

const copy = {
  login: ['Вход в Game Media', 'Войди, чтобы сохранять скриншоты и видео и общаться с игроками.', 'Войти'],
  register: ['Создай аккаунт', 'Укажи почту. Мы пришлём ссылку для создания аккаунта.', 'Отправить письмо'],
  username: ['Регистрация без почты', 'Придумай логин и пароль. В следующий раз используй их для входа.', 'Создать аккаунт'],
  verify: ['Настрой свой профиль', 'Придумай имя для коллекции и чата. Затем задай пароль.', 'Создать аккаунт'],
};

export default function AuthForm({ onAuthenticated, notice, verificationToken = '', onDismissVerification }) {
  const [mode, setMode] = useState(verificationToken ? 'verify' : 'login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [options, setOptions] = useState(null);
  const [title, description, action] = copy[mode];
  const newPassword = mode === 'verify' || mode === 'username';

  useEffect(() => {
    const controller = new AbortController();
    fetchAuthOptions(controller.signal).then(setOptions).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!verificationToken) return;
    setMode('verify');
    setPassword('');
    setShowPassword(false);
    setError('');
    setStatus('');
  }, [verificationToken]);

  function switchMode(next) {
    if (next === 'username' || mode === 'username') setEmail('');
    setMode(next);
    setPassword('');
    setShowPassword(false);
    setError('');
    setStatus('');
    if (window.location.hash.startsWith('#verify=')) {
      history.replaceState(null, '', '/');
      onDismissVerification();
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      if (mode === 'register') {
        const result = await register({ email: email.trim() });
        setStatus(options?.localMail
          ? 'Открой тестовый почтовый ящик и найди письмо для своего адреса.'
          : result.message + ' Повторно запросить ссылку можно через минуту.');
        return;
      }
      const result = mode === 'verify'
        ? await verifyEmail({ token: verificationToken, name: name.trim(), password })
        : mode === 'username' ? await registerUsername({ username: email.trim(), password })
        : await login({ identity: email.trim(), password });

      saveToken(result.token);
      switchMode('login');
      onAuthenticated(result.token);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-layout" aria-labelledby="auth-heading">
      <div className="auth-visual">
        <div className="auth-visual-copy">
          <p className="eyebrow">ТВОЯ ИГРОВАЯ КОЛЛЕКЦИЯ</p>
          <p className="visual-title">Сохраняй<br />лучшие моменты<span>.</span></p>
          <p>От первого скриншота до решающего гола.</p>
        </div>
      </div>
      <div className="auth-content">
        <div className="auth-panel" key={mode}>
          <h1 id="auth-heading">{title}</h1>
          <p className="muted">{description}</p>
          {notice && <p className="notice" role="status">{notice}</p>}
          <form onSubmit={submit}>
            <fieldset disabled={busy}>
              {mode === 'verify' ? <>
                <label htmlFor="name">Имя игрока</label>
                <input id="name" value={name} onChange={e => setName(e.target.value)}
                  autoComplete="nickname" maxLength={24} required />
              </> : <>
                <label htmlFor="email">{mode === 'register' ? 'Email' : mode === 'username' ? 'Логин' : 'Email или логин'}</label>
                <input id="email" type={mode === 'register' ? 'email' : 'text'} value={email} onChange={e => setEmail(e.target.value)}
                  maxLength={mode === 'username' ? 24 : 254} autoComplete="username"
                  pattern={mode === 'username' ? '[A-Za-z0-9_]{3,24}' : undefined} required />
                {mode === 'username' && <p className="field-hint">3–24 латинские буквы, цифры или подчёркивание</p>}
              </>}
              {mode !== 'register' && <>
                <label htmlFor="password">Пароль</label>
                <div className="password-field">
                  <input id="password" type={showPassword ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)} maxLength={72}
                    minLength={newPassword ? 10 : undefined}
                    autoComplete={newPassword ? 'new-password' : 'current-password'} required />
                  <button type="button" onClick={() => setShowPassword(value => !value)}>
                    {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    {showPassword ? 'Скрыть' : 'Показать'}
                  </button>
                </div>
                {newPassword && <p className="field-hint">Минимум 10 символов</p>}
              </>}
              {error && <p className="notice error" role="alert">{error}</p>}
              {status && <p className="notice success" role="status">{status}</p>}
              {status && options?.localMail && <a className="auth-provider" href="http://localhost:8026/" target="_blank" rel="noreferrer">Открыть тестовую почту <ArrowUpRight size={16} aria-hidden="true" /></a>}
              <button className="primary auth-submit" type="submit">{busy ? 'Подожди…' : action}<ArrowUpRight size={19} aria-hidden="true" /></button>
            </fieldset>
          </form>
          <div className="auth-switch">
            {mode !== 'login' && <button type="button" disabled={busy} onClick={() => switchMode('login')}>Вернуться ко входу</button>}
            {mode !== 'register' && <button type="button" disabled={busy} onClick={() => switchMode('register')}>
              {mode === 'verify' ? 'Запросить новую ссылку' : 'Регистрация по почте'}
            </button>}
            {mode !== 'username' && <button type="button" disabled={busy} onClick={() => switchMode('username')}>Регистрация без почты</button>}
          </div>
          {(mode === 'login' || mode === 'register') && options?.google &&
            <a className="auth-provider" href="/api/auth/google/start">Войти через Google</a>}
          {(mode === 'login' || mode === 'register') && options && !options.google &&
            <p className="muted">Вход через Google пока не настроен.</p>}
        </div>
      </div>
    </section>
  );
}
