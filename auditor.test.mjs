import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { Worker } from 'node:worker_threads';
import { domain, robotsPermite } from './audit.mjs';

test('normaliza el dominio y rechaza rutas', () => {
  assert.equal(domain('https://WWW.EJEMPLO.ES/'), 'www.ejemplo.es');
  assert.throws(() => domain('https://www.ejemplo.es/cuenta'));
});

test('aplica las reglas para cada robot', () => {
  const rules = 'User-agent: *\nDisallow: /\nUser-agent: Googlebot\nAllow: /';
  assert.equal(robotsPermite(rules, 'DMAgenticAudit'), false);
  assert.equal(robotsPermite(rules, 'Googlebot'), true);
});

test('el analizador devuelve sus 22 comprobaciones e identifica la empresa', async () => {
  const worker = new Worker(new URL('./audit-worker.mjs', import.meta.url), {
    workerData: {
      host: 'www.ejemplo.es',
      page: { body: '<title>Taller</title><h1>Taller</h1><script type="application/ld+json">{"@type":"AutoBodyShop","name":"Taller","url":"https://www.ejemplo.es/"}</script>' },
      bots: ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot'].map(name => [name, true]),
    },
  });
  const [checks] = await once(worker, 'message');
  assert.equal(checks.length, 22);
  assert.equal(checks.find(check => check.title === 'Identidad de empresa').ok, true);
});

async function inspectFixture(body, header, missingRules) {
  const worker = new Worker(new URL('./audit-worker.mjs', import.meta.url), {
    workerData: { host: 'example.com', page: { body, header }, bots: [['Googlebot', true], ['Bingbot', true]], missingRules },
  });
  const [results] = await once(worker, 'message');
  return Object.fromEntries(results.map(r => [r.title, r]));
}

test('el H1 necesita contenido, incluso si hay etiquetas anidadas', async () => {
  for (const [value, ok] of [['',false],[' <script>x</script><img alt=" ">',false],['<span>Taller</span>',true],['<a><img alt="Taller"></a>',true]]) {
    assert.equal((await inspectFixture('<h1>'+value+'</h1>'))['Encabezado principal'].ok, ok);
  }
});

test('directivas por robot y por línea de cabecera', async () => {
  for (const [header, ok] of [['otherbot: noindex',true],['otherbot: follow, none',true],['max-image-preview: none',true],['otherbot: noindex, GoogleBot: none',false],[['otherbot: follow','noindex'],false]]) {
    assert.equal((await inspectFixture('', header))['Directivas de indexación'].ok, ok);
  }
  assert.match((await inspectFixture('<meta name="bingbot" content="noindex">'))['Directivas de indexación'].detail, /Bingbot/);
});

test('sin archivo de reglas no se da por verificado el permiso', async () => {
  const result = await inspectFixture('', [], 410);
  assert.equal(result.Googlebot.level, 'info');
  assert.match(result.Googlebot.detail, /410/);
});

test('solo continúa sin robots.txt ante 404 y 410', async t => {
  const { default: dns } = await import('node:dns/promises');
  const { default: https } = await import('node:https');
  const { syncBuiltinESMExports } = await import('node:module');
  const { Readable } = await import('node:stream');
  const { inspect, RobotsError } = await import('./audit.mjs');
  const paths = [];
  let status;
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });
  t.mock.method(dns, 'resolve4', async () => ['8.8.8.8']);
  t.mock.method(https, 'get', ({ path }, callback) => {
    paths.push(path);
    const res = Readable.from([Buffer.from('<h1>Hola</h1>')]);
    res.headers = { 'content-type': 'text/html' };
    res.headersDistinct = {};
    res.statusCode = path === '/' ? 200 : status;
    queueMicrotask(() => callback(res));
    return res;
  });
  syncBuiltinESMExports();
  for (status of [403, 429, 503, 404, 410]) {
    paths.length = 0;
    if ([404, 410].includes(status)) {
      const checks = await inspect('example.com');
      assert.ok(paths.includes('/'));
      assert.match(checks.find(c => c.title === 'Googlebot').detail, new RegExp(String(status)));
    } else {
      await assert.rejects(inspect('example.com'), RobotsError);
      assert.deepEqual(paths, ['/robots.txt']);
    }
  }
});
