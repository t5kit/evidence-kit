// デモ用の業務アプリ（依存なし）。データはすべて架空のもの。
// 起動: node examples/demo-app/server.mjs  （PORT で番号を変えられる。既定 3100）
import http from 'node:http';

const PORT = Number(process.env.PORT ?? 3100);

// デモ用のアカウント。実在のシステムの情報ではない。
const DEMO_USER = { id: 'demo', password: 'demo', name: 'テスト 太郎' };

const page = (title, body) => `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>${title} | デモ業務システム</title>
<style>
  body { font-family: sans-serif; margin: 0; background: #f4f6f8; color: #222; }
  header { background: #2f5597; color: #fff; padding: 12px 24px; font-weight: bold; }
  main { max-width: 480px; margin: 40px auto; background: #fff; padding: 24px 32px; border-radius: 8px; box-shadow: 0 1px 4px #0002; }
  label { display: block; margin: 12px 0 4px; }
  input { width: 100%; padding: 8px; box-sizing: border-box; }
  button { margin-top: 20px; padding: 8px 24px; background: #2f5597; color: #fff; border: 0; border-radius: 4px; }
  .error { color: #c00000; }
</style>
</head>
<body><header>デモ業務システム</header><main>${body}</main></body>
</html>`;

const loginForm = (message = '') =>
  page(
    'ログイン',
    `<h1>ログイン</h1>
${message ? `<p class="error" role="alert">${message}</p>` : ''}
<form method="post" action="/login">
  <label for="id">ユーザーID</label><input id="id" name="id" autocomplete="off">
  <label for="password">パスワード</label><input id="password" name="password" type="password">
  <button type="submit">ログイン</button>
</form>`,
  );

const dashboard = () =>
  page('ダッシュボード', `<h1>ダッシュボード</h1><p>ようこそ、${DEMO_USER.name} さん</p>`);

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => (data += chunk));
    req.on('end', () => resolve(new URLSearchParams(data)));
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
  const send = (status, html, headers = {}) => {
    res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', ...headers });
    res.end(html);
  };

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/login')) return send(200, loginForm());
  if (req.method === 'POST' && url.pathname === '/login') {
    const form = await readBody(req);
    if (form.get('id') === DEMO_USER.id && form.get('password') === DEMO_USER.password) {
      return send(303, '', { location: '/dashboard' });
    }
    return send(200, loginForm('ユーザーIDまたはパスワードが違います'));
  }
  if (req.method === 'GET' && url.pathname === '/dashboard') return send(200, dashboard());
  send(404, page('見つかりません', '<h1>ページが見つかりません</h1>'));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`demo-app: http://127.0.0.1:${PORT}`);
});
