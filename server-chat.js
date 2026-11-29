const { createServer } = require('node:http');
const express = require('express');
const { attachChat } = require('./realtime/chat');

const app = express();
const server = createServer(app);
attachChat(server);
app.get('/health', (_req, res) => res.json({ status: 'ok' }));
const port = Number(process.env.CHAT_PORT || 3003);
server.listen(port, '127.0.0.1', () => console.log('Game Media Chat: http://127.0.0.1:' + port));
