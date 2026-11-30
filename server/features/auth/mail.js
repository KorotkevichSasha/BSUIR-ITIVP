const nodemailer = require('nodemailer');

let transport;
async function sendSignup(email, token) {
  const origin = new URL(process.env.PUBLIC_APP_URL || 'http://localhost:8081');
  const url = new URL('/', origin);
  url.hash = 'verify=' + token;
  const href = url.href.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  if (!transport) {
    const host = process.env.SMTP_HOST || '127.0.0.1';
    const port = Number(process.env.SMTP_PORT || 1025);
    const user = process.env.SMTP_USER;
    transport = nodemailer.createTransport({
      host, port, secure: port === 465,
      auth: user ? { user, pass: process.env.SMTP_PASSWORD } : undefined,
      requireTLS: process.env.SMTP_REQUIRE_TLS === 'true' || Boolean(user && port !== 465),
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
      disableFileAccess: true, disableUrlAccess: true,
    });
  }
  const sent = await transport.sendMail({
    from: process.env.MAIL_FROM || 'Game Media <hello@gamemedia.test>',
    to: email,
    subject: 'Game Media — подтверди почту',
    text: 'Открой ссылку и задай пароль. Она действует 20 минут.\n' + url.href,
    html: '<div style="background:#111518;color:#f7f9f5;padding:32px;font:16px Arial;border-radius:16px"><p style="color:#cfff55">GAME MEDIA</p><h1>Подтверди почту</h1><p>Открой ссылку и задай имя и пароль. Ссылка действует 20 минут.</p><p><a style="background:#cfff55;color:#151914;padding:12px 18px;border-radius:8px;text-decoration:none" href="' + href + '">Продолжить регистрацию</a></p><p>Если ты не запрашивал регистрацию, просто проигнорируй письмо.</p></div>',
  });
  if (!sent.accepted.length) throw new Error('SMTP rejected the recipient');
}
module.exports = { sendSignup };
