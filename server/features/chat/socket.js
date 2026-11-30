const { Server } = require('socket.io');
const { randomUUID } = require('node:crypto');
const { userFromToken, playerName } = require('../auth/routes');

const rooms = ['Общий', 'Rocket League', 'Cyberpunk 2077'];
const isAllowedOrigin = origin => !origin || origin === process.env.PUBLIC_APP_URL
  || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

function attachChat(server) {
  const io = new Server(server, {
    maxHttpBufferSize: 8192,
    cors: { origin: (origin, done) => done(null, isAllowedOrigin(origin)) },
    allowRequest: (req, done) => done(null, isAllowedOrigin(req.headers.origin)),
  });
  const history = new Map(rooms.map(room => [room, []]));
  const total = room => io.sockets.adapter.rooms.get(room)?.size || 0;
  function announce(room, text) {
    io.to(room).emit('presence', { room, text, count: total(room) });
  }

  io.use(async (socket, next) => {
    const { token, room } = socket.handshake.auth || {};
    try {
      const session = await userFromToken(token);
      if (!session || session.expiresAt <= Date.now()) return next(new Error('Войди в Game Media, чтобы открыть чат.'));
      if (!rooms.includes(room)) return next(new Error('Выбери комнату.'));
      socket.data.name = playerName(session.user);
      socket.data.expiresAt = session.expiresAt;
      socket.data.room = room;
      return next();
    } catch {
      return next(new Error('Чат временно недоступен.'));
    }
  });

  io.on('connection', socket => {
    const { name, room } = socket.data;
    socket.join(room);
    socket.emit('history', history.get(room));
    announce(room, name + ' вошёл в комнату');
    let nextMessageAt = 0;
    const expiration = setTimeout(() => {
      socket.emit('session:expired');
      socket.disconnect(true);
    }, Math.max(0, socket.data.expiresAt - Date.now()));

    socket.on('chat:send', (value, acknowledge) => {
      const reply = typeof acknowledge === 'function' ? acknowledge : () => {};
      if (Date.now() >= socket.data.expiresAt) return reply({ error: 'Сессия истекла. Войди заново.' });
      const text = typeof value === 'string' ? value.trim() : '';
      if (!text || text.length > 280) return reply({ error: 'От 1 до 280 символов' });
      if (Date.now() < nextMessageAt) return reply({ error: 'Подожди секунду перед отправкой' });
      nextMessageAt = Date.now() + 1000;
      const message = { id: randomUUID(), name, room, text, time: new Date().toISOString() };
      const messages = history.get(room);
      messages.push(message);
      if (messages.length > 30) messages.shift();
      io.to(room).emit('chat:message', message);
      reply({ ok: true });
    });

    socket.on('disconnect', () => {
      clearTimeout(expiration);
      announce(room, name + ' вышел из комнаты');
    });
  });
  return io;
}

module.exports = { attachChat };
