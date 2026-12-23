import { exclusions, headingContent } from './audit.mjs';
import {companies, identifies} from './business.mjs';
import { parentPort, workerData } from 'node:worker_threads';
import { SaxesParser } from 'saxes';
import { parse } from 'parse5';
const { page, host, bots, map, allowed } = workerData;
const root = parse(page.body);
const stack = [root],
  nodes = [];
while (stack.length) {
  const node = stack.pop();
  if (node.tagName) {
    node.a = Object.fromEntries(node.attrs.map((a) => [a.name, a.value]));
    nodes.push(node);
  }
  for (let i = (node.childNodes?.length || 0) - 1; i >= 0; i--) stack.push(node.childNodes[i]);
}
const tags = (name) => nodes.filter((n) => n.tagName === name);
const text = (n) =>
  n.childNodes
    .map((c) => c.value || '')
    .join('')
    .trim();
const meta = (key) =>
  tags('meta')
    .filter((n) => n.a.name?.toLowerCase() === key)
    .map((n) => n.a.content?.trim() || '');
const titles = tags('title').filter((n) => n.parentNode.tagName === 'head');
const canonical = tags('link').filter(
  (n) => n.parentNode.tagName === 'head' && n.a.rel?.toLowerCase().split(/\s+/).includes('canonical'),
);
const schema = tags('script').filter(
  (n) => n.a.type?.split(';')[0].trim().toLowerCase() === 'application/ld+json',
);
const missing = tags('img').filter((n) => !Object.hasOwn(n.a, 'alt')).length;
const blocked = exclusions(page.header, meta, bots.map(([name]) => name));
const h1 = tags('h1');
const checks = [];
const origin = 'https://' + host;
const base = URL.parse(tags('base').find((n) => n.a.href)?.a.href || '/', origin)?.href || origin;
const priority = new Set(['Directivas de indexación', 'Versión principal', 'Título']);
function observe(title, detail) {
  checks.push({ title, ok: null, level: 'info', detail });
}

function item(title, ok, good, bad) {
  checks.push({
    title,
    ok,
    level: ok ? 'ok' : priority.has(title) ? 'first' : 'review',
    detail: ok ? good : bad,
  });
}
item(
  'Directivas de indexación',
  !blocked.length,
  'Sin exclusión detectada para los robots revisados.',
  'Se detectó noindex o none para ' + blocked.join(', ') + '. Confirma si es intencionado.',
);
item(
  'Título',
  titles.length === 1 && !!text(titles[0]),
  'Hay un título en la cabecera.',
  'Define un título único y descriptivo en la cabecera.',
);
item(
  'Descripción',
  meta('description').length === 1 && !!meta('description')[0],
  'Hay una descripción.',
  'Incluye una descripción concreta de la oferta.',
);
item(
  'Encabezado principal',
  h1.length === 1 && headingContent(h1[0]),
  'Hay un H1 con texto o una imagen con texto alternativo.',
  h1.length === 1 ? 'El H1 está vacío. Describe el tema principal.' : 'Hay ' + h1.length + ' H1. Revisa si la jerarquía se entiende.',
);
item(
  'Versión principal',
  canonical.length === 1 &&
    !!canonical[0].a.href &&
    URL.parse(canonical[0].a.href, base)?.href === 'https://' + host + '/',
  'La URL canónica apunta a la portada consultada.',
  'Comprueba si la URL principal declarada corresponde a otra versión o idioma.',
);
item(
  'Imágenes',
  !missing,
  'No se detectan imágenes sin atributo alt.',
  missing + ' imágenes sin atributo alt. Describe las informativas y marca las decorativas con alt vacío.',
);
const objects = [], orgs = [];
let invalid = 0;
for (const script of schema) {
  try {
    const pending = [JSON.parse(text(script))];
    orgs.push(...companies(pending[0]));
    while (pending.length) {
      const o = pending.pop();
      if (!o || typeof o !== 'object') continue;
      if (o['@type']) objects.push(o);
      for (const value of Object.values(o)) if (value && typeof value === 'object') pending.push(value);
    }
  } catch {
    invalid++;
  }
}
const types = (o) =>
  [o['@type']]
    .flat()
    .filter((x) => typeof x === 'string')
    .map((x) => x.replace(/^https?:\/\/schema\.org\//, ''));
if (schema.length)
  item(
    'Datos estructurados',
    !invalid && !!objects.length,
    objects.length + ' elementos con tipo declarado. Falta validar sus propiedades.',
    invalid
      ? invalid + ' bloques con JSON ilegible. Revisa las comas y las comillas.'
      : 'No se detecta un tipo en el JSON-LD. Comprueba el marcado.',
  );
else
  observe(
    'Datos estructurados',
    'Sin JSON-LD en el HTML inicial. Valora si ayuda a identificar al responsable.',
  );
for (const [bot, allowed] of bots)
  if (workerData.missingRules) observe(bot, 'robots.txt devolvió HTTP ' + workerData.missingRules + '. Sin reglas disponibles.');
  else item(
    bot,
    allowed,
    'Sin bloqueo detectado para / en robots.txt.',
    'El archivo robots.txt restringe la portada. Confirma si es intencionado.',
  );
const languages = tags('html')[0]?.a.lang?.trim();
item(
  'Idioma',
  !!languages,
  'Idioma declarado en el documento.',
  'Indica el idioma principal en el atributo lang de HTML.',
);
const headings = nodes.filter((n) => /^h[1-6]$/.test(n.tagName));
const jumps = headings.filter((n, i) => i && Number(n.tagName[1]) > Number(headings[i - 1].tagName[1]) + 1);
if (headings.length)
  item(
    'Jerarquía de títulos',
    !jumps.length,
    'Sin saltos ascendentes de nivel.',
    jumps.length + ' saltos de nivel. Revisa si algún subtítulo necesita una sección superior.',
  );
else observe('Jerarquía de títulos', 'Sin encabezados HTML para comparar.');
const links = tags('a')
  .map((n) => n.a.href?.trim())
  .filter(Boolean);
const urls = links
  .map((x) => URL.parse(x, base))
  .filter((u) => u && ['https:', 'http:'].includes(u.protocol));
const internal = new Set(
  urls.filter((u) => u.origin === origin && u.pathname !== '/').map((u) => u.pathname),
);
item(
  'Navegación interna',
  !!internal.size,
  internal.size + ' rutas internas enlazadas. No se han visitado.',
  'Sin enlaces a otras rutas del dominio. Si hay más páginas, enlázalas con etiquetas a y href.',
);
observe(
  'Destinos externos',
  new Set(urls.filter((u) => u.origin !== origin).map((u) => u.hostname)).size +
    ' dominios externos enlazados. Comprueba manualmente qué afirmaciones respaldan.',
);
const org = orgs.find(o => identifies(o, host)) || orgs[0];
if (org) {
  item(
    'Identidad de empresa',
    identifies(org, host),
    'Hay nombre y la URL coincide con el dominio consultado.',
    'Contrasta el nombre y la URL de la empresa con la portada. Puede tratarse de una entidad distinta.',
  );
} else
  observe(
    'Identidad de empresa',
    'Sin un tipo de empresa reconocido en la raíz o el grafo JSON-LD. Revisa si corresponde declarar la organización.',
  );
const profiles = [org?.sameAs ?? []].flat();
const valid = new Set(
  profiles
    .filter(
      (x) =>
        typeof x === 'string' &&
        /^https?:$/i.test(URL.parse(x)?.protocol) &&
        !URL.parse(x).username &&
        !URL.parse(x).password,
    )
    .map((x) => new URL(x).href),
);
if (profiles.length)
  item(
    'Perfiles de marca',
    profiles.length === valid.size,
    valid.size + ' referencias distintas en sameAs. Confirma su titularidad antes de usarlas.',
    'Hay referencias duplicadas o direcciones no válidas en sameAs. Usa URL completas de la misma entidad.',
  );
else
  observe(
    'Perfiles de marca',
    'Sin perfiles asociados a la empresa detectada. Añade solo perfiles públicos que la identifiquen.',
  );
observe(
  'Autoría',
  objects.some((o) => o.author) || meta('author').some(Boolean)
    ? 'Hay indicación de autor en metadatos. Comprueba que se identifica en la página.'
    : 'Sin autor declarado en estos metadatos. En contenidos editoriales revisa la firma visible.',
);
observe(
  'Preguntas y respuestas',
  objects.some((o) => types(o).includes('FAQPage'))
    ? 'Se declara FAQPage. Contrasta cada respuesta con el contenido visible.'
    : 'Sin FAQPage. Incluye preguntas solo cuando resuelvan dudas reales.',
);
observe(
  'Contacto',
  links.some((x) => /^(tel:|mailto:|https:\/\/wa\.me\/)/i.test(x))
    ? 'Hay un enlace de contacto directo. Prueba su destino en móvil.'
    : 'Sin enlaces directos de teléfono, correo o wa.me. Revisa otras vías de contacto.',
);
if (!map)
  observe(
    'Mapa del sitio',
    allowed === false
      ? 'robots.txt impide consultar /sitemap.xml.'
      : 'No se pudo confirmar /sitemap.xml. Puede estar en otra ruta, ser demasiado grande o tener otro formato.',
  );
else {
  let kind,
    loc = '',
    count = 0;
  const path = [];
  const parser = new SaxesParser({ xmlns: true });
  parser.on('doctype', () => {
    throw Error();
  });
  parser.on('opentag', (n) => {
    path.push(n.local);
    if (path.length === 1) kind = n.local;
    if (path.length === 3) loc = '';
  });
  const add = (s) => {
    if (path.length === 3 && path[2] === 'loc') loc += s;
  };
  parser.on('text', add);
  parser.on('cdata', add);
  parser.on('closetag', () => {
    if (
      path.length === 3 &&
      path[2] === 'loc' &&
      ((kind === 'urlset' && path[1] === 'url') || (kind === 'sitemapindex' && path[1] === 'sitemap')) &&
      /^https?:$/.test(URL.parse(loc.trim())?.protocol)
    )
      count++;
    path.pop();
  });
  try {
    parser.write(map).close();
  } catch {
    count = 0;
  }
  item(
    'Mapa del sitio',
    count > 0,
    '/sitemap.xml contiene ' +
      count +
      (kind === 'urlset' ? ' URL reconocibles.' : ' mapas secundarios. No se han visitado.'),
    'Revisa el XML y las direcciones de /sitemap.xml. No se pudo interpretar su contenido.',
  );
}
parentPort.postMessage(checks);
