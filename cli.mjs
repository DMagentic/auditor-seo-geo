#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { domain, inspect, RobotsError } from './audit.mjs';

const usage = 'Uso: node cli.mjs www.ejemplo.es [--json]';
try {
  const { values, positionals } = parseArgs({
    options: { json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
    allowPositionals: true,
  });
  if (values.help) {
    console.log(usage);
  } else {
    if (positionals.length !== 1) throw Error(usage);
    let host;
    try {
      host = domain(positionals[0]);
    } catch {
      throw Error('Indica el dominio HTTPS final, sin rutas ni puertos.');
    }
    const checks = await inspect(host).catch(error => {
      if (error instanceof RobotsError) throw error;
      throw Error('No se pudo auditar la portada. Comprueba el dominio, HTTPS y robots.txt. El auditor no sigue redirecciones.');
    });
    if (values.json) console.log(JSON.stringify({ host, checks }, null, 2));
    else {
      console.log('Auditoría de portada · ' + host);
      for (const { title, level, detail } of checks) {
        const label = { ok: 'Correcto', first: 'Prioritario', review: 'Revisar', info: 'Información' }[level] || level;
        console.log(`[${label}] ${title}: ${detail}`);
      }
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
