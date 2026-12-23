# Auditor SEO y GEO de DM Agentic

Analiza la portada de un dominio público y explica qué conviene revisar para que buscadores y asistentes de IA puedan interpretar la página. Incluye 22 comprobaciones de metadatos, indexabilidad, enlaces, datos estructurados y otras señales de una portada.

## Uso

Requiere Node.js 22 o superior.

```sh
npm ci --ignore-scripts
node cli.mjs www.dmagentic.es
node cli.mjs www.dmagentic.es --json > informe.json
npm test
```

Usa el dominio HTTPS final. La herramienta consulta como máximo la portada, robots.txt y el sitemap principal. Respeta las directivas para su identificador, no sigue redirecciones y no ejecuta JavaScript de la página. Los elementos que requieren interpretación se indican para revisión manual. El informe no mide posiciones, tráfico ni citas en respuestas de IA.

Si prefieres utilizar el navegador, tienes la [versión web del auditor](https://www.dmagentic.es/recursos/auditor-seo/). Consulta también el [estudio de 474 portadas de negocios locales](https://www.dmagentic.es/recursos/estudio-webs-negocios-locales-ia/) para ver cómo interpretamos los datos y sus límites.

## Autor

[DM Agentic](https://www.dmagentic.es/) · Consultoría, automatización y desarrollo de software para pymes en España.
