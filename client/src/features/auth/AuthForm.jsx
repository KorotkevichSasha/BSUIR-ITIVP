import { useEffect, useState } from 'react';
import { ArrowUpRight, Eye, EyeOff } from 'lucide-react';
import { login, register, saveToken, verifyEmail } from '../../lib/api.js';

const copy = {
  login: ['Вход в Game Media', 'Войди, чтобы сохранять скриншоты и видео и общаться с игроками.', 'Войти'],
  register: ['Создай аккаунт', 'Укажи почту. Мы пришлём ссылку для создания аккаунта.', 'Отправить письмо'],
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
  const [title, description, action] = copy[mode];

  useEffect(() => {
    if (!verificationToken) return;
    setMode('verify');
    setPassword('');
    setShowPassword(false);
    setError('');
    setStatus('');
  }, [verificationToken]);

  function switchMode(next) {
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
        setStatus(result.message + ' Повторно запросить ссылку можно через минуту.');
        return;
      }
      const result = mode === 'verify'
        ? await verifyEmail({ token: verificationToken, name: name.trim(), password })
        : await login({ email: email.trim(), password });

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
                <label htmlFor="email">Email</label>
                <input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)}
                  maxLength={254} autoComplete="username" placeholder="player@example.com" required />
              </>}
              {mode !== 'register' && <>
                <label htmlFor="password">Пароль</label>
                <div className="password-field">
                  <input id="password" type={showPassword ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)} maxLength={72}
                    minLength={mode === 'verify' ? 10 : undefined}
                    autoComplete={mode === 'verify' ? 'new-password' : 'current-password'} required />
                  <button type="button" onClick={() => setShowPassword(value => !value)}>
                    {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    {showPassword ? 'Скрыть' : 'Показать'}
                  </button>
                </div>
                {mode === 'verify' && <p className="field-hint">Минимум 10 символов</p>}
              </>}
              {error && <p className="notice error" role="alert">{error}</p>}
              {status && <p className="notice success" role="status">{status}</p>}
              <button className="primary auth-submit" type="submit">{busy ? 'Подожди…' : action}<ArrowUpRight size={19} aria-hidden="true" /></button>
            </fieldset>
          </form>
          <div className="auth-switch">
            {mode !== 'login' && <button type="button" disabled={busy} onClick={() => switchMode('login')}>Вернуться ко входу</button>}
            {mode !== 'register' && <button type="button" disabled={busy} onClick={() => switchMode('register')}>
              {mode === 'verify' ? 'Запросить новую ссылку' : 'Создать аккаунт'}
            </button>}
          </div>
        </div>
      </div>
    </section>
  );
}
