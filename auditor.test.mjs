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
