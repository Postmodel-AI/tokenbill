const mount = new URL('.', import.meta.url).pathname.replace(/\/$/, '');
const $ = (id) => document.getElementById(id);
let token = null,
  expires = 0,
  captchaToken = null;
async function call(route, body) {
  if (token && Date.now() > expires) {
    token = null;
    throw new Error('Sign-in expired. Request a new code.');
  }
  const r = await fetch(route, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(15000),
  });
  const result = await r.json();
  if (!r.ok) throw new Error(result.error || 'Action failed');
  return result;
}
// Match the CLI and leaderboard during the first two weeks of January.
const today = new Date();
$('year').value = today.getFullYear() - (today.getMonth() === 0 && today.getDate() <= 14 ? 1 : 0);
$('year').max = today.getFullYear();
$('recover').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await call(mount + '/api/recovery/request', { email: $('email').value, captchaToken });
    $('verify').hidden = false;
    $('status').textContent =
      'If this email has recovery access, open the sign-in link in your inbox.';
  } catch (e) {
    $('status').textContent = e.message;
  } finally {
    if (window.turnstile) {
      captchaToken = null;
      $('send-code').disabled = true;
      window.turnstile.reset();
    }
  }
};
$('verify').onsubmit = async (e) => {
  e.preventDefault();
  try {
    const r = await call(mount + '/api/recovery/verify', {
      email: $('email').value,
      code: $('code').value,
    });
    token = r.accessToken;
    expires = Date.now() + r.expiresIn * 1000;
    $('code').value = '';
    $('recover').hidden = true;
    $('verify').hidden = true;
    $('owned').hidden = false;
    await load();
  } catch (e) {
    $('status').textContent = e.message;
  }
};
async function load() {
  try {
    const rows = await call(mount + '/api/mine?year=' + encodeURIComponent($('year').value));
    $('owned-list').replaceChildren();
    for (const row of rows) {
      const div = document.createElement('p'),
        label = document.createElement('span'),
        remove = document.createElement('button');
      label.textContent = row.year + ' · ' + row.scope + ' ';
      remove.textContent = 'Remove entry';
      remove.onclick = async () => {
        if (!confirm('Remove this entry from the public board and certificate page?')) return;
        try {
          await call(mount + '/api/delete', { id: row.id });
          await load();
        } catch (e) {
          $('status').textContent = e.message;
        }
      };
      div.append(label, remove);
      $('owned-list').append(div);
    }
    $('status').textContent = rows.length
      ? 'Choose an entry to remove. Downloaded images and social posts remain with their recipients.'
      : 'No entries for this year.';
  } catch (e) {
    $('status').textContent = e.message;
  }
}
$('load').onclick = load;
$('signout').onclick = () => {
  token = null;
  expires = 0;
  location.reload();
};

// Supabase's default email opens this page with a short-lived session.
// Strip it before loading third-party scripts. Never store the refresh token.
async function resumeEmailSession() {
  if (!location.hash) return false;
  const params = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, '', location.pathname);
  const access = params.get('access_token');
  const lifetime = Number(params.get('expires_in'));
  if (
    !access ||
    !/^[a-zA-Z0-9._-]{1,8192}$/.test(access) ||
    !Number.isInteger(lifetime) ||
    lifetime < 1 ||
    lifetime > 86400
  ) {
    $('status').textContent = 'This link is invalid or expired. Request a new email.';
    return false;
  }
  token = access;
  expires = Date.now() + lifetime * 1000;
  try {
    await call(mount + '/api/mine?year=' + encodeURIComponent($('year').value));
  } catch {
    token = null;
    expires = 0;
    $('status').textContent = 'Could not verify this link. Request a fresh email.';
    return false;
  }
  $('recover').hidden = true;
  $('owned').hidden = false;
  await load();
  return true;
}
if (!(await resumeEmailSession()))
  try {
    const config = await call(mount + '/api/config');
    if (config.captchaRequired) {
      $('send-code').disabled = true;
      if (!config.captchaSiteKey) throw new Error('Recovery verification is not configured');
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload = () =>
        window.turnstile.render('#captcha', {
          sitekey: config.captchaSiteKey,
          callback: (code) => {
            captchaToken = code;
            $('send-code').disabled = false;
          },
          'expired-callback': () => {
            captchaToken = null;
            $('send-code').disabled = true;
          },
        });
      script.onerror = () =>
        ($('status').textContent = 'Browser verification could not load. Please try again later.');
      document.head.append(script);
    }
  } catch (e) {
    $('send-code').disabled = true;
    $('status').textContent = e.message;
  }
