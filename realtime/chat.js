const { Server } = require('socket.io');
const { randomUUID } = require('node:crypto');

const rooms = ['Общий', 'Rocket League', 'Cyberpunk 2077'];
const isAllowedOrigin = origin => !origin || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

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

  io.use((socket, next) => {
    const { name, room } = socket.handshake.auth || {};
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 24 || !rooms.includes(room)) {
      return next(new Error('Укажи имя до 24 символов и выбери комнату'));
    }
    socket.data.name = name.trim();
    socket.data.room = room;
    next();
  });

  io.on('connection', socket => {
    const { name, room } = socket.data;
    socket.join(room);
    socket.emit('history', history.get(room));
    announce(room, name + ' вошёл в комнату');
    let nextMessageAt = 0;

    socket.on('chat:send', (value, acknowledge) => {
      const reply = typeof acknowledge === 'function' ? acknowledge : () => {};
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

    socket.on('disconnect', () => announce(room, name + ' вышел из комнаты'));
  });
  return io;
}

module.exports = { attachChat };
