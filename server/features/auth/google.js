const { createHash, randomBytes } = require('node:crypto');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('./User');

const flowCookie = 'gm_google_flow';
const resultCookie = 'gm_google_result';
const flowIssuer = 'game-media-google-flow';
const callbackPath = '/api/auth/google/callback';
const resultPath = '/api/auth/google/session';
const configured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const origin = () => new URL(process.env.PUBLIC_APP_URL || 'http://localhost:8081');
const random = () => randomBytes(32).toString('base64url');
const readCookie = (req, name) => req.headers.cookie?.split(';').map(value => value.trim())
  .find(value => value.startsWith(name + '='))?.slice(name.length + 1);
const cookieOptions = (path, sameSite = 'lax') => ({
  path, sameSite, httpOnly: true, secure: origin().protocol === 'https:',
});
function googleClient() {
  return new OAuth2Client({
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: new URL(callbackPath, origin()).href,
  });
}

async function findGoogleUser(account, email) {
  const known = await User.findOne({ googleSub: account.sub });
  if (known) return known;

  // Google is authoritative for Gmail and managed Workspace mailboxes.
  const authoritative = email.endsWith('@gmail.com') || Boolean(account.hd);
  if (!authoritative) throw new Error('NON_AUTHORITATIVE_EMAIL');
  const existing = await User.findOne({ email });
  if (existing) {
    if (!existing.emailVerifiedAt || existing.googleSub) throw new Error('LINK_CONFLICT');
    const linked = await User.findOneAndUpdate(
      { _id: existing._id, googleSub: { $exists: false } },
      { $set: { googleSub: account.sub } },
      { returnDocument: 'after' }
    );
    if (linked) return linked;
    throw new Error('LINK_CONFLICT');
  }
  return User.create({
    email, googleSub: account.sub, emailVerifiedAt: new Date(),
    name: String(account.name || email.split('@')[0]).trim().slice(0, 24),
  });
}

function installGoogleRoutes(router, { issueToken, readEmail, limit }) {
  router.get('/options', (_req, res) => res.set('Cache-Control', 'no-store').json({
    google: configured(), localMail: process.env.SMTP_HOST === 'mail',
  }));

  router.get('/google/start', limit(15), (_req, res) => {
    if (!configured()) return res.status(503).json({ error: 'Вход через Google пока не настроен.' });
    const state = random(), nonce = random(), verifier = random();
    const flow = jwt.sign({ state, nonce, verifier }, process.env.JWT_SECRET, {
      issuer: flowIssuer, expiresIn: '10m', algorithm: 'HS256',
    });
    const url = googleClient().generateAuthUrl({
      scope: ['openid', 'email', 'profile'], state, nonce,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256', prompt: 'select_account',
    });
    return res.set('Cache-Control', 'no-store')
      .cookie(flowCookie, flow, { ...cookieOptions(callbackPath), maxAge: 600000 }).redirect(url);
  });

  router.get('/google/callback', limit(20), async (req, res) => {
    const redirect = status => res.redirect(new URL('/?google=' + status, origin()).href);
    res.set('Cache-Control', 'no-store').clearCookie(flowCookie, cookieOptions(callbackPath));
    if (!configured() || typeof req.query.code !== 'string' || typeof req.query.state !== 'string') return redirect('error');
    try {
      const flow = jwt.verify(readCookie(req, flowCookie), process.env.JWT_SECRET, {
        issuer: flowIssuer, algorithms: ['HS256'],
      });
      if (flow.state !== req.query.state) return redirect('error');
      const client = googleClient();
      const { tokens } = await client.getToken({ code: req.query.code, codeVerifier: flow.verifier });
      const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: process.env.GOOGLE_CLIENT_ID });
      const account = ticket.getPayload();
      const email = readEmail(account?.email);
      if (!email || account.email_verified !== true || account.nonce !== flow.nonce || !account.sub) return redirect('error');
      const user = await findGoogleUser(account, email);
      res.cookie(resultCookie, issueToken(user), { ...cookieOptions(resultPath, 'strict'), maxAge: 60000 });
      return redirect('ok');
    } catch (error) {
      console.error('Google login failed:', error.code || error.name);
      return redirect('error');
    }
  });

  router.post('/google/session', (req, res) => {
    const token = readCookie(req, resultCookie);
    res.set('Cache-Control', 'no-store').clearCookie(resultCookie, cookieOptions(resultPath, 'strict'));
    if (req.get('Origin') && req.get('Origin') !== origin().origin) return res.sendStatus(403);
    return token ? res.json({ token }) : res.status(401).json({ error: 'Повтори вход через Google.' });
  });
}

module.exports = { installGoogleRoutes };
