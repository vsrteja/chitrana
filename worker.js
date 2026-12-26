// Chitrana admin login helper: lets the /admin page sign in with GitHub.
// Needs two secrets set in Cloudflare: GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.

function page(body, status) {
  return new Response(body, { status: status || 200, headers: { 'content-type': 'text/html;charset=utf-8' } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/auth') {
      const state = crypto.randomUUID();
      const redirect = url.origin + '/api/callback';
      const gh = new URL('https://github.com/login/oauth/authorize');
      gh.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
      gh.searchParams.set('redirect_uri', redirect);
      gh.searchParams.set('scope', 'repo,user');
      gh.searchParams.set('state', state);
      return new Response(null, {
        status: 302,
        headers: { Location: gh.toString(), 'Set-Cookie': 'oauth_state=' + state + '; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600' }
      });
    }

    if (url.pathname === '/api/callback') {
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const cookie = (request.headers.get('Cookie') || '').match(/oauth_state=([^;]+)/);
      if (!code || !state || !cookie || cookie[1] !== state) {
        return page('<p>Login failed (state mismatch). Close this window and try again.</p>', 400);
      }
      const r = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', 'user-agent': 'chitrana-admin' },
        body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code: code, redirect_uri: url.origin + '/api/callback' })
      });
      const data = await r.json();
      let status, content;
      if (data.access_token) {
        status = 'success';
        content = { token: data.access_token, provider: 'github' };
      } else {
        status = 'error';
        content = { message: data.error_description || data.error || 'unknown error' };
      }
      const msg = 'authorization:github:' + status + ':' + JSON.stringify(content);
      return page(
        '<!doctype html><meta charset="utf-8"><body><p>Signing you in…</p><script>' +
        '(function(){var m=' + JSON.stringify(msg).replace(/</g, '\\u003c') + ',o=' + JSON.stringify(url.origin) + ';' +
        'function recv(e){if(e.origin!==o||e.source!==window.opener)return;window.opener.postMessage(m,o);window.removeEventListener("message",recv,false);setTimeout(function(){window.close()},300)}' +
        'window.addEventListener("message",recv,false);' +
        'window.opener.postMessage("authorizing:github",o);})();' +
        '</script></body>'
      );
    }

    return new Response('Not found', { status: 404 });
  }
};
