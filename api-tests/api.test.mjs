// 実際のアプリのレスポンスが docs/openapi.yaml の型（スキーマ）と具体例に合っているかを確かめる API テスト。
//
// 前提：サンプルデータを入れた直後の（空の DB から起動した）バックエンドが動いていること。
//       テストはデータを書き換えるので、やり直すときは DB を作り直してからバックエンドを起動し直す。
// 使い方：API_BASE=http://localhost:18082 node --test api.test.mjs
//
// 各リクエストについて次を確かめる。
// - ステータスコードが仕様書のその操作に載っている
// - 仕様書にボディがあれば Content-Type が合っていて、ボディがスキーマに合う。ボディが無ければ空
// - 仕様書のヘッダー（Set-Cookie・Cache-Control）が返る
// - 具体例（example / examples）が、サンプルデータで同じ操作をしたときのレスポンスと一致する
//   （日時と、アップロードで決まる画像の URL だけは値を比べず、形式と時間差だけを比べる）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const BASE = process.env.API_BASE ?? 'http://localhost:18082';
const spec = YAML.parse(readFileSync(fileURLToPath(new URL('../docs/openapi.yaml', import.meta.url)), 'utf8'));

const ajv = new Ajv2020({ strict: false, allErrors: true, validateSchema: false });
addFormats(ajv);
ajv.addFormat('int64', true);
ajv.addFormat('binary', true);
ajv.addSchema(spec, 'openapi');

// ---------------------------------------------------------------- 仕様書を引く

const esc = (s) => s.replace(/~/g, '~0').replace(/\//g, '~1');
const at = (pointer) => pointer.split('/').slice(1).reduce((o, k) => o?.[k.replace(/~1/g, '/').replace(/~0/g, '~')], spec);

/** $ref をたどり、[実体, JSON ポインター] を返す。 */
function deref(obj, pointer) {
  while (obj && obj.$ref) {
    pointer = obj.$ref.slice(1);
    obj = at(pointer);
  }
  return [obj, pointer];
}

function responseSpec(method, template, status) {
  const op = spec.paths[template]?.[method];
  assert.ok(op, `仕様書に ${method.toUpperCase()} ${template} がない`);
  const raw = op.responses[String(status)];
  assert.ok(raw, `${method.toUpperCase()} ${template} のステータス ${status} が仕様書に載っていない`);
  return deref(raw, `/paths/${esc(template)}/${method}/responses/${status}`);
}

/** 仕様書の具体例（example または examples の 1 つ）を取り出す。 */
function exampleOf(method, template, status, name) {
  const [resp] = responseSpec(method, template, status);
  const media = resp.content['application/json'];
  if (name == null) {
    assert.ok('example' in media, `${method.toUpperCase()} ${template} ${status} に example がない`);
    return media.example;
  }
  const [ex] = deref(media.examples?.[name]);
  assert.ok(ex, `${method.toUpperCase()} ${template} ${status} に examples.${name} がない`);
  return ex.value;
}

// ---------------------------------------------------------------- HTTP

class Client {
  constructor() {
    this.cookie = null;
  }

  async call(method, path, { json, form, headers = {}, rawBody } = {}) {
    const h = { 'Accept-Language': 'ja', ...headers };
    if (this.cookie) h.Cookie = this.cookie;
    let body = rawBody;
    if (json !== undefined) {
      h['Content-Type'] = 'application/json';
      body = JSON.stringify(json);
    } else if (form) {
      body = form;
    }
    const res = await fetch(BASE + path, { method: method.toUpperCase(), headers: h, body, redirect: 'manual' });
    const setCookie = res.headers.get('set-cookie');
    const m = setCookie && /JSESSIONID=([^;]+)/.exec(setCookie);
    if (m) this.cookie = `JSESSIONID=${m[1]}`;
    const text = await res.text();
    return { status: res.status, headers: res.headers, text };
  }

  /**
   * リクエストを送り、レスポンスが仕様書（template の method、ステータス status）に合っているかを確かめる。
   * JSON ならパースしたボディを返す。
   */
  async check(method, template, path, status, opts) {
    const res = await this.call(method, path, opts);
    assert.equal(res.status, status, `${method.toUpperCase()} ${path}：期待 ${status}、実際 ${res.status} ${res.text}`);
    const [resp, pointer] = responseSpec(method, template, status);

    for (const name of Object.keys(resp.headers ?? {})) {
      assert.ok(res.headers.get(name), `${method.toUpperCase()} ${path}：ヘッダー ${name} が返っていない`);
    }
    if (!resp.content) {
      assert.equal(res.text, '', `${method.toUpperCase()} ${path}：仕様ではボディなしだが、ボディが返った：${res.text}`);
      return undefined;
    }
    const type = (res.headers.get('content-type') ?? '').split(';')[0].trim();
    assert.ok(type in resp.content,
      `${method.toUpperCase()} ${path}：Content-Type ${type} が仕様書に無い（${Object.keys(resp.content)}）`);
    if (type !== 'application/json') return res;

    const body = JSON.parse(res.text);
    const validate = ajv.getSchema(`openapi#${pointer}/content/${esc(type)}/schema`.replace(/#\/paths/, '#/paths'));
    assert.ok(validate, `スキーマが見つからない：${pointer}`);
    assert.ok(validate(body),
      `${method.toUpperCase()} ${path}：スキーマに合わない\n${ajv.errorsText(validate.errors, { separator: '\n' })}\n${res.text}`);
    return body;
  }
}

async function loginAs(email) {
  const c = new Client();
  await c.check('post', '/api/auth/login', '/api/auth/login', 200, { json: { email, password: 'password123' } });
  return c;
}

// ---------------------------------------------------------------- 具体例との比較

const UPLOADED = /^\/api\/images\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|gif|webp)$/;

/** 比べられない値（日時、アップロード画像の URL）を置き換える。 */
function normalize(v) {
  if (Array.isArray(v)) return v.map(normalize);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => {
      if (k === 'createdAt' && typeof x === 'string') return [k, '<日時>'];
      if (typeof x === 'string' && UPLOADED.test(x)) return [k, '<アップロード画像>'];
      return [k, normalize(x)];
    }));
  }
  return v;
}

/** 一覧の具体例の日時の「間隔」が、実際の間隔と合っているか（サンプルデータは起動時刻から何時間前かで決まる）。 */
function assertSameIntervals(actual, example) {
  const t = (xs) => xs.map((x) => Date.parse(x.createdAt));
  const [a, e] = [t(actual), t(example)];
  for (let i = 1; i < e.length; i++) {
    const diff = Math.abs((a[i] - a[0]) - (e[i] - e[0]));
    assert.ok(diff < 60_000,
      `具体例の日時の間隔が実際と違う：例 ${example[i].createdAt} - ${example[0].createdAt}、実際 ${actual[i].createdAt} - ${actual[0].createdAt}`);
  }
}

function assertExample(actual, example, { prefix = false } = {}) {
  if (prefix) {
    assert.ok(Array.isArray(actual) && actual.length >= example.length, '一覧の件数が具体例より少ない');
    actual = actual.slice(0, example.length);
  }
  assert.deepEqual(normalize(actual), normalize(example));
  if (Array.isArray(example) && example.length > 1 && example[0].createdAt) assertSameIntervals(actual, example);
}

const png = () => new Blob([Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')],
{ type: 'image/png' });

function imageForm(fields, blob = png(), filename = 'a.png') {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.append(k, String(v));
  if (blob) f.append('image', blob, filename);
  return f;
}

// ================================================================= テスト

let hana, taro, yuki;

test('前提：サンプルデータを入れた直後の DB である', async () => {
  hana = await loginAs('hana@example.com');
  taro = await loginAs('taro@example.com');
  yuki = await loginAs('yuki@example.com');
  const all = await taro.check('get', '/api/pets', '/api/pets', 200);
  assert.equal(all.length, 5, 'ペットが 5 匹ではない。DB を作り直してからバックエンドを起動し直すこと');
});

// ---------------------------------------------------------------- 認証

test('POST /api/auth/login：成功・メールの大文字小文字・失敗・入力エラー', async () => {
  const c = new Client();
  const me = await c.check('post', '/api/auth/login', '/api/auth/login', 200,
    { json: { email: 'HANA@Example.com', password: 'password123' } });
  assertExample(me, exampleOf('post', '/api/auth/login', 200));

  const bad = await new Client().check('post', '/api/auth/login', '/api/auth/login', 401,
    { json: { email: 'hana@example.com', password: 'wrong-password' } });
  assertExample(bad, exampleOf('post', '/api/auth/login', 401));
  const noUser = await new Client().check('post', '/api/auth/login', '/api/auth/login', 401,
    { json: { email: 'nobody@example.com', password: 'password123' } });
  assertExample(noUser, exampleOf('post', '/api/auth/login', 401));

  const invalid = await new Client().check('post', '/api/auth/login', '/api/auth/login', 400,
    { json: { email: 'hana@example.com', password: '' } });
  assertExample(invalid, exampleOf('post', '/api/auth/login', 400));
});

test('POST /api/auth/login：変換できないボディ（400）、Content-Type 違い（415）は Spring 標準のエラー', async () => {
  const c = new Client();
  const broken = await c.call('post', '/api/auth/login', { rawBody: '{', headers: { 'Content-Type': 'application/json' } });
  assert.equal(broken.status, 400);
  assert.deepEqual(Object.keys(JSON.parse(broken.text)).sort(), ['error', 'path', 'status', 'timestamp']);
  const wrongType = await c.call('post', '/api/auth/login', { rawBody: 'x', headers: { 'Content-Type': 'text/plain' } });
  assert.equal(wrongType.status, 415);
  assert.deepEqual(Object.keys(JSON.parse(wrongType.text)).sort(), ['error', 'path', 'status', 'timestamp']);
});

test('GET /api/auth/me：ログイン中・未ログイン（401、ボディなし）', async () => {
  const me = await hana.check('get', '/api/auth/me', '/api/auth/me', 200);
  assertExample(me, exampleOf('get', '/api/auth/me', 200));
  await new Client().check('get', '/api/auth/me', '/api/auth/me', 401);
});

test('POST /api/auth/register：成功（Cookie 発行・ログイン状態）・重複・入力エラー', async () => {
  const c = new Client();
  const me = await c.check('post', '/api/auth/register', '/api/auth/register', 201,
    { json: { email: 'new.user@example.com', password: 'password123', displayName: ' はな ' } });
  assert.deepEqual({ ...me, id: 0 }, { id: 0, email: 'new.user@example.com', displayName: 'はな' });
  const ex = exampleOf('post', '/api/auth/register', 201);
  assert.deepEqual(Object.keys(me), Object.keys(ex));
  assert.deepEqual(await c.check('get', '/api/auth/me', '/api/auth/me', 200), me);

  const dup = await new Client().check('post', '/api/auth/register', '/api/auth/register', 409,
    { json: { email: 'HANA@example.com', password: 'password123', displayName: 'はな' } });
  assertExample(dup, exampleOf('post', '/api/auth/register', 409));

  const invalid = await new Client().check('post', '/api/auth/register', '/api/auth/register', 400,
    { json: { email: 'not-an-email', password: 'short', displayName: 'はな' } });
  assertExample(invalid, exampleOf('post', '/api/auth/register', 400));

  // email の前後の空白は取り除かれず、形式エラーになる
  const padded = await new Client().check('post', '/api/auth/register', '/api/auth/register', 400,
    { json: { email: ' padded@example.com ', password: 'password123', displayName: 'x' } });
  assert.deepEqual(Object.keys(padded.errors), ['email']);
});

test('POST /api/auth/logout：ログイン中・未ログインとも 204', async () => {
  const c = await loginAs('yuki@example.com');
  await c.check('post', '/api/auth/logout', '/api/auth/logout', 204);
  await c.check('get', '/api/auth/me', '/api/auth/me', 401);
  await new Client().check('post', '/api/auth/logout', '/api/auth/logout', 204);
});

// ---------------------------------------------------------------- ペット（読み取り）

test('GET /api/pets：検索の具体例・全件は新しい順・未ログイン 401', async () => {
  const found = await taro.check('get', '/api/pets', '/api/pets?q=%E3%83%9D', 200); // q=ポ
  assertExample(found, exampleOf('get', '/api/pets', 200, 'PetList'));
  const all = await taro.check('get', '/api/pets', '/api/pets?q=', 200);
  assert.deepEqual(all.map((p) => p.name), ['ぴょん', 'レオ', 'ココ', 'ミケ', 'ポチ']);
  const none = await taro.check('get', '/api/pets', '/api/pets?q=zzz', 200);
  assert.deepEqual(none, []);
  await new Client().check('get', '/api/pets', '/api/pets', 401);
});

test('GET /api/pets/{id}：具体例・404・ID が数値でない（Spring 標準の 400）', async () => {
  const pochi = await taro.check('get', '/api/pets/{id}', '/api/pets/1', 200);
  assertExample(pochi, exampleOf('get', '/api/pets/{id}', 200, 'PetPochiViewedByTaro'));
  const nf = await taro.check('get', '/api/pets/{id}', '/api/pets/9999', 404);
  assertExample(nf, at('/components/responses/PetNotFound').content['application/json'].example);
  const res = await taro.call('get', '/api/pets/abc');
  assert.equal(res.status, 400);
  assert.equal(JSON.parse(res.text).error, 'Bad Request');
});

test('GET /api/me/pets：具体例（はなのペット、古い順）', async () => {
  const mine = await hana.check('get', '/api/me/pets', '/api/me/pets', 200);
  assertExample(mine, exampleOf('get', '/api/me/pets', 200));
});

test('GET /api/me/following：具体例の要素が含まれる・すべて followedByMe', async () => {
  const list = await taro.check('get', '/api/me/following', '/api/me/following', 200);
  assert.ok(list.every((p) => p.followedByMe));
  for (const ex of exampleOf('get', '/api/me/following', 200, 'PetList')) {
    assert.deepEqual(list.find((p) => p.id === ex.id), ex);
  }
});

// ---------------------------------------------------------------- 投稿（読み取り）

test('GET /api/timeline：具体例（たろうのタイムラインの先頭）・ページング', async () => {
  const tl = await taro.check('get', '/api/timeline', '/api/timeline', 200);
  assertExample(tl, exampleOf('get', '/api/timeline', 200), { prefix: true });
  // フォロー中（ポチ・ミケ・ぴょん）＋自分（ココ）の投稿 8 件、新しい順
  assert.equal(tl.length, 8);
  const times = tl.map((p) => Date.parse(p.createdAt));
  assert.deepEqual(times, [...times].sort((a, b) => b - a));

  assert.deepEqual(await taro.check('get', '/api/timeline', '/api/timeline?page=1', 200), []);
  assert.deepEqual(await taro.check('get', '/api/timeline', '/api/timeline?page=-1', 200), tl);
  const bad = await taro.check('get', '/api/timeline', '/api/timeline?page=abc', 400);
  assert.equal(bad.status, 400);
});

test('GET /api/pets/{petId}/posts：具体例・404', async () => {
  const posts = await taro.check('get', '/api/pets/{petId}/posts', '/api/pets/1/posts', 200);
  assertExample(posts, exampleOf('get', '/api/pets/{petId}/posts', 200, 'PostList'));
  await taro.check('get', '/api/pets/{petId}/posts', '/api/pets/9999/posts', 404);
});

test('GET /api/posts/{id}：具体例・404', async () => {
  const post = await taro.check('get', '/api/posts/{id}', '/api/posts/1', 200);
  assertExample(post, exampleOf('get', '/api/posts/{id}', 200, 'PostPochiViewedByTaro'));
  const nf = await taro.check('get', '/api/posts/{id}', '/api/posts/9999', 404);
  assertExample(nf, at('/components/responses/PostNotFound').content['application/json'].example);
});

test('GET /api/posts/{id}/comments：具体例（古い順）・404', async () => {
  const list = await taro.check('get', '/api/posts/{id}/comments', '/api/posts/1/comments', 200);
  assert.deepEqual(normalize(list), normalize(exampleOf('get', '/api/posts/{id}/comments', 200)));
  await taro.check('get', '/api/posts/{id}/comments', '/api/posts/9999/comments', 404);
});

// ---------------------------------------------------------------- 画像

test('GET /api/images/{key}：サンプル画像（SVG、キャッシュ 7 日）・404・形式が不正なキー（404）・ログイン不要', async () => {
  const res = await new Client().check('get', '/api/images/{key}', '/api/images/seed-post-pochi-1.svg', 200);
  assert.equal(res.headers.get('content-type'), 'image/svg+xml');
  assert.equal(res.headers.get('cache-control'), 'max-age=604800');
  const ex = exampleOf('get', '/api/images/{key}', 404);
  assertExample(await new Client().check('get', '/api/images/{key}', '/api/images/nothing.png', 404), ex);
  assertExample(await new Client().check('get', '/api/images/{key}', '/api/images/.hidden', 404), ex);
});

// ---------------------------------------------------------------- ペット（書き込み）

test('PUT /api/pets/{id}：具体例・誕生日を非公開にすると他人には null・403・404', async () => {
  const req = spec.paths['/api/pets/{id}'].put.requestBody.content['application/json'].example;
  const updated = await hana.check('put', '/api/pets/{id}', '/api/pets/1', 200, { json: req });
  assertExample(updated, exampleOf('put', '/api/pets/{id}', 200));

  const seen = await taro.check('get', '/api/pets/{id}', '/api/pets/1', 200);
  assert.equal(seen.birthday, null);
  assert.equal(seen.birthdayPublic, false);

  // 元に戻す
  await hana.check('put', '/api/pets/{id}', '/api/pets/1', 200, {
    json: { ...req, bio: '柴犬の男の子。ボールを追いかけるのが大好き。', birthdayPublic: true },
  });
  const forbidden = await taro.check('put', '/api/pets/{id}', '/api/pets/1', 403, { json: req });
  assertExample(forbidden, at('/components/responses/Forbidden').content['application/json'].example);
  await hana.check('put', '/api/pets/{id}', '/api/pets/9999', 404, { json: req });
});

test('POST /api/pets：具体例・入力チェック・誕生日のルール・定義外の species', async () => {
  const req = at('/components/examples/PetRequestExample').value;
  const created = await hana.check('post', '/api/pets', '/api/pets', 201, { json: req });
  assertExample(created, exampleOf('post', '/api/pets', 201));

  const bad = at('/components/responses/PetRequestBadRequest').content['application/json'].examples;
  const post400 = (json) => hana.check('post', '/api/pets', '/api/pets', 400, { json });
  assertExample(await post400({ name: ' ', species: null }), bad.validation.value);
  assertExample(await post400({ name: 'a', species: 'DOG', birthYear: 2020 }), bad.birthdayIncomplete.value);
  assertExample(await post400({ name: 'a', species: 'DOG', birthMonth: 3 }), bad.birthdayIncomplete.value);
  assertExample(await post400({ name: 'a', species: 'DOG', birthMonth: 2, birthDay: 30 }), bad.invalidDate.value);
  assertExample(await post400({ name: 'a', species: 'DOG', birthYear: 2023, birthMonth: 2, birthDay: 29 }),
    bad.invalidDate.value);
  const leap = await hana.check('post', '/api/pets', '/api/pets', 201,
    { json: { name: 'うるう', species: 'OTHER', birthMonth: 2, birthDay: 29 } });
  assert.deepEqual(leap.birthday, { year: null, month: 2, day: 29 });
  // 送らなかった項目は null／false
  assert.equal(leap.bio, null);
  assert.equal(leap.birthdayPublic, false);
  assert.equal(leap.memorial, false);

  const species = await post400({ name: 'a', species: 'FISH' });
  assert.equal(species.error, 'Bad Request');
});

// ---------------------------------------------------------------- フォロー

test('PUT/DELETE /api/pets/{petId}/follow：冪等・自分のペット（400）・404', async () => {
  const p = '/api/pets/{petId}/follow';
  await taro.check('put', p, '/api/pets/1/follow', 204); // フォロー済み
  await hana.check('put', p, '/api/pets/5/follow', 204);
  await hana.check('put', p, '/api/pets/5/follow', 204);
  assert.equal((await hana.check('get', '/api/pets/{id}', '/api/pets/5', 200)).followedByMe, true);
  assertExample(await hana.check('put', p, '/api/pets/1/follow', 400), exampleOf('put', p, 400));
  await hana.check('put', p, '/api/pets/9999/follow', 404);

  await hana.check('delete', p, '/api/pets/5/follow', 204);
  await hana.check('delete', p, '/api/pets/5/follow', 204);
  await hana.check('delete', p, '/api/pets/9999/follow', 204);
  assert.equal((await hana.check('get', '/api/pets/{id}', '/api/pets/5', 200)).followedByMe, false);
});

// ---------------------------------------------------------------- 投稿（書き込み）

test('POST /api/posts：具体例・入力エラー・403・404・petId なし・5MB 超', async () => {
  const caption = '今日もボールあそび！ 何回でも投げてほしいワン';
  const created = await hana.check('post', '/api/posts', '/api/posts', 201,
    { form: imageForm({ petId: 1, caption: `  ${caption}  ` }) });
  assertExample(created, exampleOf('post', '/api/posts', 201));
  assert.ok(Math.abs(Date.parse(created.createdAt) - Date.now()) < 60_000);

  const blank = await hana.check('post', '/api/posts', '/api/posts', 201, { form: imageForm({ petId: 1, caption: '  ' }) });
  assert.equal(blank.caption, null);

  const p = '/api/posts';
  assertExample(await hana.check('post', p, p, 400, { form: imageForm({ petId: 1, caption: 'あ'.repeat(1001) }) }),
    exampleOf('post', p, 400, 'captionTooLong'));
  assertExample(await hana.check('post', p, p, 400, { form: imageForm({ petId: 1 }, null) }),
    exampleOf('post', p, 400, 'noImage'));
  assertExample(await hana.check('post', p, p, 400,
    { form: imageForm({ petId: 1 }, new Blob(['GIF'], { type: 'application/octet-stream' }), 'a.bin') }),
  exampleOf('post', p, 400, 'unsupportedType'));
  assertExample(await taro.check('post', p, p, 403, { form: imageForm({ petId: 1 }) }), exampleOf('post', p, 403));
  await hana.check('post', p, p, 404, { form: imageForm({ petId: 9999 }) });
  const noPet = await hana.check('post', p, p, 400, { form: imageForm({}) });
  assert.equal(noPet.error, 'Bad Request');
  const big = new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: 'image/png' });
  await hana.check('post', p, p, 413, { form: imageForm({ petId: 1 }, big) });

  // 後片付け（以降のテストの投稿 ID をずらさないよう、作った投稿は消す）
  await hana.check('delete', '/api/posts/{id}', `/api/posts/${created.id}`, 204);
  await hana.check('delete', '/api/posts/{id}', `/api/posts/${blank.id}`, 204);
});

test('PUT/DELETE /api/posts/{id}/like：冪等・自分の投稿にもいいねできる・404', async () => {
  const p = '/api/posts/{id}/like';
  await hana.check('put', p, '/api/posts/1/like', 204);
  await hana.check('put', p, '/api/posts/1/like', 204);
  const post = await hana.check('get', '/api/posts/{id}', '/api/posts/1', 200);
  assert.equal(post.likeCount, 3);
  assert.equal(post.likedByMe, true);
  await hana.check('put', p, '/api/posts/9999/like', 404);
  await hana.check('delete', p, '/api/posts/1/like', 204);
  await hana.check('delete', p, '/api/posts/1/like', 204);
  await hana.check('delete', p, '/api/posts/9999/like', 204);
  assert.equal((await hana.check('get', '/api/posts/{id}', '/api/posts/1', 200)).likeCount, 2);
});

test('POST /api/posts/{id}/comments と DELETE：具体例・入力エラー・403・404', async () => {
  const p = '/api/posts/{id}/comments';
  const created = await taro.check('post', p, '/api/posts/1/comments', 201, { json: { body: '  いい笑顔！ ' } });
  assertExample(created, exampleOf('post', p, 201));
  assertExample(await taro.check('post', p, '/api/posts/1/comments', 400, { json: { body: '   ' } }),
    exampleOf('post', p, 400));
  await taro.check('post', p, '/api/posts/1/comments', 400, { json: { body: 'あ'.repeat(501) } });
  await taro.check('post', p, '/api/posts/9999/comments', 404, { json: { body: 'x' } });

  const d = '/api/posts/{id}/comments/{commentId}';
  // 投稿の飼い主（はな）でも、他人のコメントは消せない
  await hana.check('delete', d, `/api/posts/1/comments/${created.id}`, 403);
  const nf = exampleOf('delete', d, 404);
  assertExample(await taro.check('delete', d, `/api/posts/2/comments/${created.id}`, 404), nf);
  assertExample(await taro.check('delete', d, `/api/posts/9999/comments/${created.id}`, 404), nf);
  await taro.check('delete', d, `/api/posts/1/comments/${created.id}`, 204);
  await taro.check('delete', d, `/api/posts/1/comments/${created.id}`, 404);
});

test('DELETE /api/posts/{id}：403・204・404', async () => {
  const p = '/api/posts/{id}';
  await taro.check('delete', p, '/api/posts/10', 403);
  await yuki.check('delete', p, '/api/posts/10', 204);
  await yuki.check('delete', p, '/api/posts/10', 404);
});

// ポチのプロフィール画像が変わり、ほかの具体例（seed-avatar-pochi.svg）と合わなくなるので最後のほうに置く
test('POST /api/pets/{id}/avatar：具体例・空ファイル・形式違い・image なし・403・404・5MB 超（413）', async () => {
  const p = '/api/pets/{id}/avatar';
  const pet = await hana.check('post', p, '/api/pets/1/avatar', 200, { form: imageForm({}) });
  assertExample(pet, exampleOf('post', p, 200));
  const img = await new Client().check('get', '/api/images/{key}', pet.avatarUrl, 200);
  assert.equal(img.headers.get('content-type'), 'image/png');

  assertExample(await hana.check('post', p, '/api/pets/1/avatar', 400,
    { form: imageForm({}, new Blob([], { type: 'image/png' })) }), exampleOf('post', p, 400, 'empty'));
  assertExample(await hana.check('post', p, '/api/pets/1/avatar', 400,
    { form: imageForm({}, new Blob(['hello'], { type: 'text/plain' }), 'a.txt') }), exampleOf('post', p, 400, 'unsupportedType'));
  const noImage = await hana.check('post', p, '/api/pets/1/avatar', 400, { form: imageForm({ x: 1 }, null) });
  assert.equal(noImage.error, 'Bad Request');
  await taro.check('post', p, '/api/pets/1/avatar', 403, { form: imageForm({}) });
  await hana.check('post', p, '/api/pets/9999/avatar', 404, { form: imageForm({}) });

  const big = new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: 'image/png' });
  const tooLarge = await hana.check('post', p, '/api/pets/1/avatar', 413, { form: imageForm({}, big) });
  assertExample(tooLarge, at('/components/responses/PayloadTooLarge').content['application/json'].example);
});

test('ログインが必要な API は、未ログインだと 401（ボディなし）', async () => {
  const anon = new Client();
  for (const [path, item] of Object.entries(spec.paths)) {
    for (const [method, op] of Object.entries(item)) {
      if (method === 'parameters' || (op.security && op.security.length === 0)) continue;
      const concrete = path.replace(/\{[^}]+\}/g, '1');
      await anon.check(method, path, concrete, 401);
    }
  }
});
