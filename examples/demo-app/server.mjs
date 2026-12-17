// デモ用の業務アプリ（依存なし）。ログイン・顧客登録・顧客検索・帳票出力がある。
// データはすべて架空のもので、サーバーを止めると消える。
// 起動: node examples/demo-app/server.mjs  （PORT で番号を変えられる。既定 3100）
import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT ?? 3100);

// デモ用のアカウント。実在のシステムの情報ではない。
const DEMO_USER = { id: 'demo', password: 'demo', name: 'テスト 太郎' };

const CATEGORIES = ['法人', '個人'];

/** 顧客データ（架空） */
const customers = [
  { no: 'C0001', name: '見本 一郎', email: 'ichiro@example.com', category: '法人' },
  { no: 'C0002', name: '見本 花子', email: 'hanako@example.com', category: '個人' },
  { no: 'C0003', name: '試験 次郎', email: 'jiro@example.com', category: '法人' },
];
let nextNo = customers.length + 1;

const sessions = new Set();

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const page = (title, body, { loggedIn = true } = {}) => `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>${esc(title)} | デモ業務システム</title>
<style>
  body { font-family: sans-serif; margin: 0; background: #f4f6f8; color: #222; }
  header { background: #2f5597; color: #fff; padding: 12px 24px; display: flex; gap: 24px; align-items: center; }
  header b { margin-right: auto; }
  header a { color: #fff; }
  main { max-width: 720px; margin: 32px auto; background: #fff; padding: 24px 32px; border-radius: 8px; box-shadow: 0 1px 4px #0002; }
  label { display: block; margin: 12px 0 4px; }
  input, select { width: 100%; padding: 8px; box-sizing: border-box; }
  button, .button { display: inline-block; margin-top: 20px; padding: 8px 24px; background: #2f5597; color: #fff; border: 0; border-radius: 4px; text-decoration: none; font-size: 14px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th, td { border: 1px solid #ccc; padding: 6px 8px; text-align: left; }
  th { background: #d9e1f2; }
  .error { color: #c00000; }
  .success { color: #1e7b34; }
  .search { display: flex; gap: 8px; align-items: end; }
  .search button { margin-top: 0; white-space: nowrap; }
</style>
</head>
<body>
<header><b>デモ業務システム</b>${
  loggedIn
    ? '<a href="/dashboard">メニュー</a><a href="/customers/new">顧客登録</a><a href="/customers">顧客検索</a><a href="/reports/customers">帳票</a>'
    : ''
}</header>
<main>${body}</main>
</body>
</html>`;

const loginForm = (message = '') =>
  page(
    'ログイン',
    `<h1>ログイン</h1>
${message ? `<p class="error" role="alert">${esc(message)}</p>` : ''}
<form method="post" action="/login">
  <label for="id">ユーザーID</label><input id="id" name="id" autocomplete="off">
  <label for="password">パスワード</label><input id="password" name="password" type="password">
  <button type="submit">ログイン</button>
</form>`,
    { loggedIn: false },
  );

const dashboard = () =>
  page(
    'ダッシュボード',
    `<h1>ダッシュボード</h1>
<p>ようこそ、${esc(DEMO_USER.name)} さん</p>
<ul>
  <li><a href="/customers/new">顧客登録</a></li>
  <li><a href="/customers">顧客検索</a></li>
  <li><a href="/reports/customers">顧客一覧帳票</a></li>
</ul>`,
  );

const customerForm = (values = {}, errors = []) =>
  page(
    '顧客登録',
    `<h1>顧客登録</h1>
${errors.length ? `<ul class="error" role="alert">${errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
<form method="post" action="/customers">
  <label for="name">氏名</label><input id="name" name="name" value="${esc(values.name)}">
  <label for="email">メールアドレス</label><input id="email" name="email" value="${esc(values.email)}">
  <label for="category">区分</label>
  <select id="category" name="category">${CATEGORIES.map(
    (c) => `<option${values.category === c ? ' selected' : ''}>${c}</option>`,
  ).join('')}</select>
  <button type="submit">登録</button>
</form>`,
  );

const customerTable = (list) =>
  `<table>
  <thead><tr><th>顧客番号</th><th>氏名</th><th>メールアドレス</th><th>区分</th></tr></thead>
  <tbody>${list
    .map((c) => `<tr><td>${c.no}</td><td>${esc(c.name)}</td><td>${esc(c.email)}</td><td>${c.category}</td></tr>`)
    .join('')}</tbody>
</table>`;

const searchPage = (q) => {
  const hits = q === undefined ? [] : customers.filter((c) => c.name.includes(q) || c.no === q);
  const result =
    q === undefined
      ? ''
      : hits.length
        ? `<p role="status">${hits.length} 件見つかりました</p>${customerTable(hits)}`
        : '<p role="status">該当する顧客はいません</p>';
  return page(
    '顧客検索',
    `<h1>顧客検索</h1>
<form method="get" action="/customers" class="search">
  <div style="flex:1"><label for="q">氏名または顧客番号</label><input id="q" name="q" value="${esc(q)}"></div>
  <button type="submit">検索</button>
</form>
${result}`,
  );
};

const report = () =>
  page(
    '顧客一覧帳票',
    `<h1>顧客一覧帳票</h1>
<p>出力日: ${new Date().toISOString().slice(0, 10)}　件数: ${customers.length} 件</p>
${customerTable(customers)}
<a class="button" href="/reports/customers.csv" download>CSV ダウンロード</a>`,
  );

const toCsv = () =>
  '\uFEFF' +
  ['顧客番号,氏名,メールアドレス,区分', ...customers.map((c) => [c.no, c.name, c.email, c.category].join(','))].join(
    '\r\n',
  ) +
  '\r\n';

function validate({ name, email }) {
  const errors = [];
  if (!name) errors.push('氏名を入力してください');
  if (!email) errors.push('メールアドレスを入力してください');
  else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.push('メールアドレスの形式が正しくありません');
  return errors;
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => (data += chunk));
    req.on('end', () => resolve(Object.fromEntries(new URLSearchParams(data))));
  });
}

function sessionOf(req) {
  const m = /(?:^|;\s*)session=([^;]+)/.exec(req.headers.cookie ?? '');
  return m && sessions.has(m[1]) ? m[1] : undefined;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
  const send = (status, body, headers = {}) => {
    res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', ...headers });
    res.end(body);
  };
  const redirect = (location, headers = {}) => send(303, '', { location, ...headers });
  const route = `${req.method} ${url.pathname}`;

  // ログイン不要のページ
  if (route === 'GET /' || route === 'GET /login') return send(200, loginForm());
  if (route === 'POST /login') {
    const form = await readBody(req);
    if (form.id === DEMO_USER.id && form.password === DEMO_USER.password) {
      const id = crypto.randomUUID();
      sessions.add(id);
      return redirect('/dashboard', { 'set-cookie': `session=${id}; HttpOnly; Path=/; SameSite=Lax` });
    }
    return send(200, loginForm('ユーザーIDまたはパスワードが違います'));
  }

  // ここから先はログインが必要
  if (!sessionOf(req)) return redirect('/login');

  if (route === 'GET /dashboard') return send(200, dashboard());
  if (route === 'GET /customers/new') return send(200, customerForm());
  if (route === 'POST /customers') {
    const form = await readBody(req);
    const values = { name: form.name?.trim(), email: form.email?.trim(), category: form.category };
    const errors = validate(values);
    if (errors.length) return send(200, customerForm(values, errors));
    const customer = { no: `C${String(nextNo++).padStart(4, '0')}`, ...values };
    customers.push(customer);
    return redirect(`/customers/${customer.no}?registered=1`);
  }
  const detail = /^\/customers\/(C\d{4})$/.exec(url.pathname);
  if (req.method === 'GET' && detail) {
    const c = customers.find((x) => x.no === detail[1]);
    if (!c) return send(404, page('見つかりません', '<h1>顧客が見つかりません</h1>'));
    const message = url.searchParams.has('registered')
      ? `<p class="success" role="status">登録しました（顧客番号 ${c.no}）</p>`
      : '';
    return send(200, page('顧客詳細', `<h1>顧客詳細</h1>${message}${customerTable([c])}`));
  }
  if (route === 'GET /customers') {
    const q = url.searchParams.get('q');
    return send(200, searchPage(q === null ? undefined : q.trim()));
  }
  if (route === 'GET /reports/customers') return send(200, report());
  if (route === 'GET /reports/customers.csv') {
    return send(200, toCsv(), {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="customers.csv"',
    });
  }
  send(404, page('見つかりません', '<h1>ページが見つかりません</h1>'));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`demo-app: http://127.0.0.1:${PORT}`);
});
