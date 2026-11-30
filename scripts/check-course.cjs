const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');

const app = 'http://localhost:8081';
const mail = 'http://localhost:8026';
const email = 'course-check-' + randomUUID() + '@example.test';
const password = randomBytes(18).toString('hex');
const name = 'Игрок проверки';

async function post(path, body) {
  return fetch(app + '/api/auth/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function check() {
  assert.equal((await post('register', { email })).status, 202);
  assert.equal((await post('login', { email, password })).status, 401);
  const inbox = await (await fetch(mail + '/api/v1/messages')).json();
  const match = inbox.messages.find(message => message.To.some(recipient => recipient.Address === email));
  assert.ok(match, 'Verification email received in Mailpit');
  const message = await (await fetch(mail + '/api/v1/message/' + match.ID)).json();
  const token = message.Text.match(/#verify=([a-f0-9]{64})/)?.[1];
  assert.ok(token, 'Email contains a verification link');

  const signup = await post('verify-email', { token, name, password });
  assert.equal(signup.status, 201);
  assert.equal((await post('verify-email', { token, name, password })).status, 410);
  const login = await post('login', { email, password });
  assert.equal(login.status, 200);
  const { token: session } = await login.json();
  const profile = await fetch(app + '/api/auth/profile', { headers: { Authorization: 'Bearer ' + session } });
  assert.equal(profile.status, 200);
  assert.equal((await profile.json()).name, name);

  const mediaUrl = '/media/night-city.svg';
  const headers = { Authorization: 'Bearer ' + session, 'Content-Type': 'application/json' };
  const created = await fetch(app + '/api/posts', {
    method: 'POST', headers,
    body: JSON.stringify({ title: 'Проверка коллекции', game: 'Game Media', mediaType: 'screenshot', mediaUrl, description: 'Тестовая публикация' }),
  });
  assert.equal(created.status, 201);
  const { id } = await created.json();
  const postUrl = app + '/api/posts/' + id;
  try {
    const post = await fetch(postUrl, { headers });
    assert.equal(post.status, 200);
    assert.equal((await post.json()).mediaUrl, mediaUrl);
    assert.equal((await fetch(app + '/api' + mediaUrl)).status, 200);
  } finally {
    assert.equal((await fetch(postUrl, { method: 'DELETE', headers })).status, 200);
  }
  console.log('Registration, SMTP, verification, login, profile, publications and media verified.');
}

check().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
