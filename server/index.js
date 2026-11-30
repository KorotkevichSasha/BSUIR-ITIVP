require('dotenv').config();
const { createServer } = require('node:http');
const app = require('./app');
const { connectMongo, mongoose } = require('./config/db');
const { attachChat } = require('./features/chat/socket');
const User = require('./features/auth/User');
const Signup = require('./features/auth/Signup');
const Post = require('./features/posts/Post');

async function startServer() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required');
  await connectMongo();
  await Promise.all([User, Signup, Post].map(model => model.createIndexes()));

  const server = createServer(app);
  const io = attachChat(server);
  const port = Number(process.env.MONGO_PORT) || 3002;
  const host = process.env.MONGO_HOST || '127.0.0.1';
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      resolve();
    });
  });
  console.log('Game Media API listening on port', port);
  async function close() {
    await io.close();
    await mongoose.disconnect();
  }
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
}

startServer().catch(async error => {
  console.error('Game Media startup failed:', error.code || error.name);
  process.exitCode = 1;
  await mongoose.disconnect();
});
