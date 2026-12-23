<p align="center">
  <a href="https://www.dmagentic.es/recursos/auditor-seo/">
    <img src="https://www.dmagentic.es/assets/og/recursos-auditor-seo.jpg" alt="Auditor SEO y GEO de DM Agentic" width="720">
  </a>
</p>

# Auditor SEO y GEO de DM Agentic

**Descubre qué pueden leer los buscadores en tu portada y qué conviene revisar primero.** Ejecuta 22 comprobaciones y llévate un informe legible o un JSON para analizar con tu agente de código.

[**Probar en el navegador**](https://www.dmagentic.es/recursos/auditor-seo/) · [Empezar en terminal](#inicio-rápido) · [Usar con Codex o Claude Code](#usar-con-codex-o-claude-code) · [Ver el estudio de 474 webs](https://www.dmagentic.es/recursos/estudio-webs-negocios-locales-ia/)

## Qué comprueba

| Comprueba | Te ayuda a detectar |
| --- | --- |
| Indexación y rastreo | Directivas de indexación, versión principal, mapa del sitio y reglas para robots de búsqueda, incluidos algunos de IA. |
| Contenido de la portada | Título, descripción, encabezados, idioma, textos alternativos y navegación. |
| Identidad y contexto | Datos estructurados, nombre y dominio de la empresa, perfiles oficiales y señales que requieren revisión manual. |

## Inicio rápido

Necesitas Git y **Node.js 22 o superior**. El comando usa el dominio HTTPS final, sin rutas ni puertos.

~~~sh
git clone https://github.com/DMagentic/auditor-seo-geo.git
cd auditor-seo-geo
npm ci --ignore-scripts
node cli.mjs www.dmagentic.es
~~~

Ejemplo de salida real al auditar la web de DM Agentic:

~~~text
Auditoría de portada · www.dmagentic.es
[Correcto] Título: Hay un título en la cabecera.
[Correcto] Encabezado principal: Hay un H1 con texto o una imagen con texto alternativo.
[Correcto] Identidad de empresa: Hay nombre y la URL coincide con el dominio consultado.
~~~

Para guardar el informe completo en JSON:

~~~sh
node cli.mjs www.dmagentic.es --json > informe.json
~~~

## Usar con Codex o Claude Code

Después de clonar el repositorio e instalar las dependencias, abre **una** de estas herramientas desde la carpeta del auditor:

| Herramienta | Cómo abrirla |
| --- | --- |
| **Codex** | Selecciona la carpeta en la app de Codex o ejecuta `codex` en la terminal. [Documentación de Codex CLI](https://developers.openai.com/codex/cli) |
| **Claude Code** | Ejecuta `claude` en la terminal. [Inicio rápido de Claude Code](https://code.claude.com/docs/en/quickstart) |

### Comandos rápidos

Desde la carpeta del auditor, con las dependencias ya instaladas y el asistente de tu elección configurado. Cambia `www.dmagentic.es` por el dominio HTTPS final que quieres analizar.

**Codex**

~~~sh
codex 'Ejecuta node cli.mjs www.dmagentic.es --json, guarda la salida en informe.json y resume las tres revisiones prioritarias con su evidencia. No modifiques la web.'
~~~

**Claude Code**

~~~sh
claude 'Ejecuta node cli.mjs www.dmagentic.es --json, guarda la salida en informe.json y resume las tres revisiones prioritarias con su evidencia. No modifiques la web.'
~~~

Si el asistente no tiene acceso de red, genera el JSON desde tu terminal con el comando de arriba y pídele que lea el archivo.

### Prompt detallado para la app o el chat

Copia este encargo y sustituye el dominio por el tuyo:

~~~text
Ejecuta node cli.mjs www.dmagentic.es --json y guarda la salida en informe.json.
Resume los 3 puntos que conviene revisar primero. Para cada uno cita la comprobación,
explica qué ha observado realmente el auditor y cómo verificarías la mejora.
Separa los problemas detectados de las comprobaciones manuales. Si la ejecución se
bloquea, explica el motivo. Entrega el informe sin modificar la web ni publicar nada.
~~~

Si la sesión del agente no tiene acceso a Internet, ejecuta el comando desde tu terminal y abre el archivo `informe.json` con el agente. Puedes usar el mismo encargo a partir de «Resume los 3 puntos».

## Alcance del informe

El auditor lee el HTML inicial de la portada y consulta `robots.txt` y el mapa principal cuando sus reglas lo permiten. No sigue redirecciones ni ejecuta JavaScript de la página. Los resultados describen señales observadas en una portada. La indexación efectiva, las posiciones, las citas en IA y el rendimiento requieren comprobaciones adicionales.

Para ejecutar las pruebas locales, usa `npm test`.

---

Desarrollado por [**DM Agentic**](https://www.dmagentic.es/), desde Sagunto, Valencia. Consultoría de IA, automatización y software a medida para pymes en España.

### Cómo interpretar los avisos

El auditor distingue las órdenes generales de las dirigidas a un robot concreto. Un H1 vacío requiere revisión. Si robots.txt devuelve 404 o 410, continúa e indica que faltan reglas. Si el servidor deniega el acceso, limita las peticiones o falla, se detiene antes de consultar la portada.

### Licencia

Este repositorio es público y actualmente no incluye una licencia de código abierto. Para consultas sobre redistribución o integración del código, escribe a hola@dmagentic.es.
