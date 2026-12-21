// コードにあるエンドポイント（メソッド + パス）が、すべて docs/openapi.yaml に載っているかを確かめる。
//
// - @RestController の @RequestMapping（クラス）と @GetMapping などのメソッド側のパスをつなげて集める
// - Spring Security の logoutUrl(...) で定義したエンドポイントも集める
// - パスパラメーターの名前（{id} と {petId} など）の違いは無視して比べる
//
// 使い方：node check-endpoints.mjs   （仕様書に無いエンドポイントがあれば終了コード 1）
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const javaRoot = join(root, 'backend/src/main/java');
const specPath = join(root, 'docs/openapi.yaml');

const HTTP_METHODS = ['get', 'post', 'put', 'delete', 'patch', 'head', 'options'];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.java') ? [p] : [];
  });
}

/** アノテーションの引数から、パスの一覧を取り出す（"..." / value = "..." / path = {"...", "..."}）。 */
function pathsOf(args) {
  if (args == null || args.trim() === '') return [''];
  const named = args.match(/\b(?:value|path)\s*=\s*(\{[^}]*\}|"[^"]*")/);
  const target = named ? named[1] : /^\s*(\{[^}]*\}|"[^"]*")/.exec(args)?.[1];
  if (!target) return [''];
  return [...target.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
}

function methodsOf(args) {
  const m = args?.match(/method\s*=\s*(\{[^}]*\}|RequestMethod\.\w+)/);
  if (!m) return HTTP_METHODS.slice(0, 5); // method 指定なしの @RequestMapping はすべてのメソッドを受ける
  return [...m[1].matchAll(/RequestMethod\.(\w+)/g)].map((x) => x[1].toLowerCase());
}

const join2 = (a, b) => ('/' + [a, b].filter(Boolean).join('/')).replace(/\/+/g, '/').replace(/(.)\/$/, '$1');
const normalize = (p) => p.replace(/\{[^}]+\}/g, '{}');

// --- コードからエンドポイントを集める ---
const codeEndpoints = [];
for (const file of walk(javaRoot)) {
  const src = readFileSync(file, 'utf8');
  const rel = relative(root, file);

  if (/@(Rest)?Controller\b/.test(src)) {
    const classIdx = src.search(/\bclass\s+\w+/);
    const header = src.slice(0, classIdx);
    const body = src.slice(classIdx);
    const classMapping = /@RequestMapping\s*(?:\(([^)]*)\))?/.exec(header);
    const bases = classMapping ? pathsOf(classMapping[1]) : [''];

    const re = /@(Get|Post|Put|Delete|Patch|Request)Mapping\s*(?:\(([^)]*)\))?/g;
    for (const m of body.matchAll(re)) {
      const methods = m[1] === 'Request' ? methodsOf(m[2]) : [m[1].toLowerCase()];
      const line = src.slice(0, classIdx + m.index).split('\n').length;
      for (const base of bases) {
        for (const p of pathsOf(m[2])) {
          for (const method of methods) {
            codeEndpoints.push({ method, path: join2(base, p), where: `${rel}:${line}` });
          }
        }
      }
    }
  }

  // Spring Security が受けるエンドポイント（コントローラーが無い）
  for (const m of src.matchAll(/\.logoutUrl\(\s*"([^"]+)"\s*\)/g)) {
    const line = src.slice(0, m.index).split('\n').length;
    codeEndpoints.push({ method: 'post', path: m[1], where: `${rel}:${line}（logoutUrl）` });
  }
}

// --- 仕様書からエンドポイントを集める ---
const spec = YAML.parse(readFileSync(specPath, 'utf8'));
const specEndpoints = [];
for (const [path, item] of Object.entries(spec.paths ?? {})) {
  for (const method of HTTP_METHODS) {
    if (item[method]) specEndpoints.push({ method, path });
  }
}

const key = (e) => `${e.method.toUpperCase()} ${normalize(e.path)}`;
const specKeys = new Set(specEndpoints.map(key));
const codeKeys = new Set(codeEndpoints.map(key));

const missing = codeEndpoints.filter((e) => !specKeys.has(key(e)));
const extra = specEndpoints.filter((e) => !codeKeys.has(key(e)));

console.log(`コードのエンドポイント：${codeEndpoints.length} 件 / 仕様書のエンドポイント：${specEndpoints.length} 件\n`);
for (const e of [...codeEndpoints].sort((a, b) => key(a).localeCompare(key(b)))) {
  const ok = specKeys.has(key(e));
  console.log(`${ok ? '  OK  ' : '  NG  '} ${e.method.toUpperCase().padEnd(6)} ${e.path.padEnd(38)} ${e.where}`);
}

if (extra.length) {
  console.log('\n仕様書にあるが、コードに見つからないエンドポイント：');
  for (const e of extra) console.log(`  ${e.method.toUpperCase().padEnd(6)} ${e.path}`);
}
if (missing.length) {
  console.log(`\n仕様書に載っていないエンドポイントが ${missing.length} 件あります。`);
  process.exit(1);
}
console.log(extra.length ? '\nコードのエンドポイントはすべて載っています（仕様書の側に余分があります）。' : '\nコードと仕様書のエンドポイントは一致しています。');
process.exit(extra.length ? 1 : 0);
