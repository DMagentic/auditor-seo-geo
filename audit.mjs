import { resolve4 } from 'node:dns/promises';
import { get } from 'node:https';
import { Worker } from 'node:worker_threads';
import ipaddr from 'ipaddr.js';

export function domain(input) {
  if (typeof input !== 'string' || input.length > 265) throw Error();
  const host = input
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/$/, '')
    .toLowerCase();
  if (
    host.length > 253 ||
    !/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host) ||
    /\.(internal|local|localhost|test|invalid|lan|home|onion|arpa)$/.test(host)
  )
    throw Error();
  return host;
}

export function publicIP(ip) {
  return (
    ipaddr.IPv4.isValidFourPartDecimal(ip) &&
    ipaddr.parse(ip).range() === 'unicast' &&
    !ip.startsWith('169.254.') &&
    ip !== '168.63.129.16'
  );
}
function read(host, ip, path, signal) {
  return new Promise((ok, fail) => {
    const req = get(
      {
        hostname: ip,
        servername: host,
        port: 443,
        path,
        agent: false,
        signal,
        headers: {
          Host: host,
          'User-Agent': 'DMAgenticAudit/2.0 (+https://www.dmagentic.es/recursos/auditor-seo/)',
          'Accept-Encoding': 'identity',
          Accept:
            path === '/' ? 'text/html' : path === '/robots.txt' ? 'text/plain' : 'application/xml, text/xml',
        },
      },
      (res) => {
        const type = res.headers['content-type'] || '';
        if (path === '/robots.txt' && [404, 410].includes(res.statusCode)) {
          res.destroy();
          return ok({ body: '', missing: res.statusCode });
        }
        if (
          res.statusCode !== 200 ||
          !(path === '/sitemap.xml'
            ? /^(application|text)\/xml(?:;|$)/i.test(type)
            : type.split(';')[0].trim().toLowerCase() === (path === '/' ? 'text/html' : 'text/plain'))
        ) {
          res.destroy();
          return fail(Error('Respuesta no compatible'));
        }
        let size = 0;
        const bufs = [];
        res.on('error', fail);
        res.on('data', (chunk) => {
          size += chunk.length;
          if (size > (path === '/' ? 1024 * 1024 : 512000)) {
            res.destroy();
            fail(Error('Tamaño excesivo'));
            return;
          }
          bufs.push(chunk);
        });
        res.on('end', () =>
          ok({ body: Buffer.concat(bufs).toString('utf8'), header: res.headersDistinct['x-robots-tag'] || [] }),
        );
      },
    );
    req.on('error', fail);
  });
}
export async function inspect(input) {
  const host = domain(input);
  const signal = AbortSignal.timeout(10000);
  const ips = await Promise.race([
    resolve4(host),
    new Promise((_, fail) => signal.addEventListener('abort', () => fail(Error()), { once: true })),
  ]);
  if (!ips.length || !ips.every(publicIP)) throw Error();
  const robots = await read(host, ips[0], '/robots.txt', signal).catch(() => {
    throw new RobotsError('No se pudo leer robots.txt. La auditoría se detuvo antes de consultar la portada.');
  });
  if (!robotsPermite(robots.body, 'DMAgenticAudit')) throw new RobotsError('robots.txt restringe el acceso del auditor a la portada.');
  const page = await read(host, ips[0], '/', signal);
  // Only the fixed local path, never follow destinations supplied in a document.
  const allowed = robotsPermite(robots.body, 'DMAgenticAudit', '/sitemap.xml');
  const map = allowed
    ? await read(host, ips[0], '/sitemap.xml', AbortSignal.any([signal, AbortSignal.timeout(2500)])).catch(
        () => null,
      )
    : null;
  const bots = ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot'].map((name) => [
    name,
    robotsPermite(robots.body, name),
  ]);
  return new Promise((ok, fail) => {
    const worker = new Worker(new URL('./audit-worker.mjs', import.meta.url), {
      execArgv: [],
      workerData: { page, host, bots, missingRules: robots.missing, map: map?.body, allowed },
      resourceLimits: { maxOldGenerationSizeMb: 80 },
    });
    const timer = setTimeout(() => {
      worker.terminate();
      fail(Error());
    }, 2500);
    worker.once('message', ok);
    worker.once('error', fail);
    worker.once('exit', () => {
      clearTimeout(timer);
      fail(Error());
    });
  });
}
export function robotsPermite(txt, bot, path = '/') {
  const groups = [];
  let current = null,
    lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const m = raw.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    if (key === 'user-agent') {
      if (!lastWasAgent) groups.push((current = { agents: [], rules: [] }));
      current.agents.push(m[2].toLowerCase());
      lastWasAgent = true;
    } else if (key === 'allow' || key === 'disallow') {
      lastWasAgent = false;
      if (current && (key === 'allow' || key === 'disallow') && m[2])
        current.rules.push({ allow: key === 'allow', path: m[2] });
    }
  }
  const name = bot.toLowerCase();
  const own = groups.filter((g) => g.agents.includes(name));
  const rules = (own.length ? own : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules);
  const hits = rules.filter((r) => coincide(r.path, path));
  hits.sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return hits[0]?.allow ?? true;
}

function coincide(rule, path) {
  const end = rule.endsWith('$');
  const parts = (end ? rule.slice(0, -1) : rule).split('*');
  if (!path.startsWith(parts[0])) return false;
  if (parts.length === 1) return !end || path === parts[0];
  let at = parts[0].length;
  for (const part of parts.slice(1, -1)) {
    const next = path.indexOf(part, at);
    if (next < 0) return false;
    at = next + part.length;
  }
  const rest = path.slice(at);
  return end ? rest.endsWith(parts.at(-1)) : rest.includes(parts.at(-1));
}

export class RobotsError extends Error {}

// Separate header fields reset the scope. Commas within a field inherit it.
export function exclusions(header, meta, agents) {
  const found = new Set();
  const names = new Map(agents.map(name => [name.toLowerCase(), name]));
  const excludes = value => /(?:^|[\s,])(noindex|none)(?=$|[\s,])/i.test(
    value.replace(/max-image-preview\s*:\s*none\b/gi, '')
  );
  for (const [key, name] of [['robots', 'todos'], ...names]) {
    if (meta(key).some(excludes)) found.add(name);
  }
  for (const line of [header ?? ''].flat()) {
    let scope = 'todos';
    for (let part of line.split(',')) {
      const prefix = part.trim().toLowerCase().match(/^([a-z0-9_*-]+)\s*:/);
      if (prefix && !['max-image-preview','max-video-preview','max-snippet','unavailable_after'].includes(prefix[1])) {
        scope = prefix[1] === '*' ? 'todos' : names.get(prefix[1]);
        part = part.slice(part.indexOf(':') + 1);
      }
      if (scope && excludes(part)) found.add(scope);
    }
  }
  return [...found];
}

export function headingContent(node) {
  const pending = [node];
  while (pending.length) {
    const n = pending.pop();
    if (['script','style','template','noscript'].includes(n.tagName)) continue;
    if (n.nodeName === '#text' && n.value.trim()) return true;
    if (n.tagName === 'img' && n.attrs.some(a => a.name === 'alt' && a.value.trim())) return true;
    for (const child of n.childNodes || []) pending.push(child);
  }
  return false;
}
