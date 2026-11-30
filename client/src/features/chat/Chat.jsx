import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { ArrowLeft } from 'lucide-react';
import './chat.css';

const rooms = ['Общий', 'Rocket League', 'Cyberpunk 2077'];

export default function Chat({ accountName, token, onUnauthorized }) {
  const [room, setRoom] = useState(rooms[0]);
  const [session, setSession] = useState(null);
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState([]);
  const [presence, setPresence] = useState(null);
  const [text, setText] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!session) return;
    const connection = io({
      auth: { room: session.room, token }, autoConnect: false,
    });
    connection.on('connect', () => { setConnected(true); setNotice(''); });
    connection.on('disconnect', () => { setConnected(false); setPresence(null); });
    connection.on('connect_error', error => setNotice('Ошибка подключения: ' + error.message));
    connection.on('session:expired', onUnauthorized);
    connection.on('history', setMessages);
    connection.on('chat:message', message => setMessages(items => [...items.slice(-29), message]));
    connection.on('presence', setPresence);
    setSocket(connection);
    connection.connect();
    return () => { connection.removeAllListeners(); connection.disconnect(); };
  }, [session, token, onUnauthorized]);

  function join(event) {
    event.preventDefault();
    setMessages([]);
    setPresence(null);
    setNotice('');
    setSession({ room });
  }

  function leave() {
    setSession(null);
    setSocket(null);
    setConnected(false);
    setPresence(null);
    setNotice('');
  }

  async function send(event) {
    event.preventDefault();
    if (!connected || !socket || !text.trim() || pending) return;
    setPending(true);
    setNotice('');
    try {
      const result = await socket.timeout(5000).emitWithAck('chat:send', text);
      if (result.ok) setText('');
      else setNotice(result.error);
    } catch {
      setNotice('Подтверждение не пришло. Проверь чат перед повторной отправкой.');
    } finally {
      setPending(false);
    }
  }

  return <section className="live-chat">
    <a className="chat-back-link icon-link" href="/"><ArrowLeft size={16} aria-hidden="true" /> К публикациям</a>
    <p className="eyebrow">GAME MEDIA</p>
    <h1>Чат игроков</h1>
    {session ? <>
      <div className="chat-info">
        <strong>{session.room} · {accountName}</strong>
        <span>{connected ? 'В сети: ' + (presence?.count ?? '…') : 'Соединение прервано'}</span>
        <button type="button" disabled={pending} onClick={leave}>Покинуть комнату</button>
      </div>
      <p className="chat-presence" role="status">{presence?.text}</p>
      <ul className="chat-messages" aria-label="Сообщения">
        {messages.length === 0 && <li>Пока сообщений нет.</li>}
        {messages.map(message => <li key={message.id}>
          <strong>{message.name}</strong> <time>{new Date(message.time).toLocaleTimeString('ru-RU')}</time>
          <p>{message.text}</p>
        </li>)}
      </ul>
      <form onSubmit={send} className="chat-form">
        <label>Сообщение<input value={text} maxLength={280} onChange={e => setText(e.target.value)} disabled={pending} required /></label>
        <button disabled={!connected || pending || !text.trim()}>Отправить</button>
      </form>
    </> : <form onSubmit={join} className="chat-form">
      <p>Вы входите как <strong>{accountName}</strong></p>
      <label>Комната<select value={room} onChange={e => setRoom(e.target.value)}>
        {rooms.map(value => <option key={value}>{value}</option>)}
      </select></label>
      <button>Войти в чат</button>
    </form>}
    {notice && <p role="alert">{notice}</p>}
  </section>;
}
