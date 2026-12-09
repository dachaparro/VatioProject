// Genera la matriz de validación de requerimientos a partir de los resultados de las pruebas:
//   reportes/unitarias.json  (Vitest)    y    reportes/e2e.xml  (node:test, formato JUnit)
// Salida: reportes/matriz-validacion.html, .md y .json. Termina con error si alguna prueba falla.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const REQUISITOS = [
  ['RF01', 'Configuración inicial'],
  ['RF02', 'Registrar lectura manual'],
  ['RF03', 'Registrar lectura con foto'],
  ['RF04', 'Calcular consumo'],
  ['RF05', 'Definir límite mensual de kWh'],
  ['RF06', 'Avisos por límite (80 % y 100 %)'],
  ['RF07', 'Alerta anticipada por proyección'],
  ['RF08', 'Proyectar valor de la factura'],
  ['RF09', 'Historial con gráficas'],
  ['RF10', 'Editar y eliminar lecturas'],
  ['RF11', 'Calculadora por electrodoméstico'],
  ['RF12', 'Recordatorio de lectura'],
  ['RF13', 'Editar configuración'],
  ['RF14', 'Exportar datos (CSV)'],
  ['RF15', 'Importar datos (CSV)'],
  ['NAV', 'Flujo de navegación'],
  ['RNF02', 'Disponibilidad sin conexión'],
  ['RNF03', 'Privacidad: sin servidores externos'],
  ['RNF06', 'Usabilidad: registrar en dos toques'],
];

const casos = [];

// Pruebas unitarias (Vitest JSON)
try {
  const u = JSON.parse(await readFile('reportes/unitarias.json', 'utf8'));
  for (const archivo of u.testResults) {
    for (const t of archivo.assertionResults) {
      const titulo = [...t.ancestorTitles, t.title].join(' › ');
      casos.push({ tipo: 'Unitaria', titulo, ok: t.status === 'passed' });
    }
  }
} catch (e) {
  console.error('No se encontró reportes/unitarias.json:', e.message);
}

// Pruebas de extremo a extremo (JUnit de node:test)
try {
  const x = await readFile('reportes/e2e.xml', 'utf8');
  for (const m of x.matchAll(/<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g)) {
    const nombre = /name="([^"]*)"/.exec(m[1])?.[1] ?? '';
    const cuerpo = m[3] ?? '';
    const titulo = nombre.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));
    casos.push({ tipo: 'Extremo a extremo', titulo, ok: !/<(failure|error)\b/.test(cuerpo) && !/<skipped\b/.test(cuerpo) });
  }
} catch (e) {
  console.error('No se encontró reportes/e2e.xml:', e.message);
}

const idDe = (titulo) => /^(RF\d\d|RNF\d\d|NAV)\b/.exec(titulo)?.[1];

const filas = REQUISITOS.map(([id, nombre]) => {
  const propios = casos.filter((c) => idDe(c.titulo) === id);
  const aprobados = propios.filter((c) => c.ok).length;
  return {
    id,
    nombre,
    unitarias: propios.filter((c) => c.tipo === 'Unitaria'),
    e2e: propios.filter((c) => c.tipo === 'Extremo a extremo'),
    aprobados,
    total: propios.length,
    estado: propios.length === 0 ? 'Sin pruebas' : aprobados === propios.length ? 'Aprobado' : 'Falló',
  };
});

const rf = filas.filter((f) => f.id.startsWith('RF'));
const rfAprobados = rf.filter((f) => f.estado === 'Aprobado').length;
const porcentaje = Math.round((rfAprobados / rf.length) * 1000) / 10;
const totalCasos = casos.length;
const casosOk = casos.filter((c) => c.ok).length;
const fecha = new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'long', timeStyle: 'short' });

const resumen = { fecha, porcentajeRF: porcentaje, rfAprobados, rfTotal: rf.length, casosAprobados: casosOk, casosTotal: totalCasos, filas };
await mkdir('reportes', { recursive: true });
await writeFile('reportes/matriz-validacion.json', JSON.stringify(resumen, null, 2));

// Markdown
const md = [
  `# Matriz de validación de requerimientos — Vatio`,
  ``,
  `Generada el ${fecha} a partir de ${totalCasos} pruebas automáticas (${casosOk} aprobadas).`,
  ``,
  `**Requerimientos funcionales validados: ${rfAprobados} de ${rf.length} (${porcentaje} %).**`,
  ``,
  `| ID | Requerimiento | Pruebas unitarias | Pruebas de extremo a extremo | Estado |`,
  `| --- | --- | --- | --- | --- |`,
  ...filas.map(
    (f) =>
      `| ${f.id} | ${f.nombre} | ${f.unitarias.filter((c) => c.ok).length}/${f.unitarias.length} | ${f.e2e.filter((c) => c.ok).length}/${f.e2e.length} | ${f.estado} |`,
  ),
  ``,
  `## Casos de prueba`,
  ``,
  ...casos.map((c) => `- [${c.ok ? 'x' : ' '}] (${c.tipo}) ${c.titulo}`),
  ``,
].join('\n');
await writeFile('reportes/matriz-validacion.md', md);

// HTML independiente, para abrir en el navegador o adjuntar al release
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Matriz de validación — Vatio</title>
<style>
body{font-family:system-ui,sans-serif;margin:0;background:#f3f5fa;color:#19203d}
main{max-width:960px;margin:0 auto;padding:32px 20px}
h1{font-size:1.6rem;margin:0 0 4px}
.sub{color:#5d6684;margin:0 0 24px}
.cifra{display:flex;gap:16px;flex-wrap:wrap;margin-bottom:24px}
.cifra div{background:#fff;border:1px solid #dde2ef;border-radius:14px;padding:14px 18px}
.cifra strong{display:block;font-size:1.8rem}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #dde2ef;border-radius:14px;overflow:hidden}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid #dde2ef;vertical-align:top;font-size:.92rem}
th{background:#14245c;color:#fff;font-weight:600}
.ok{color:#1f9d6b;font-weight:700}.mal{color:#d7263d;font-weight:700}
ul{margin:4px 0 0;padding-left:18px}li{margin:2px 0}li.mal{font-weight:400}
</style></head><body><main>
<h1>Matriz de validación de requerimientos</h1>
<p class="sub">Vatio 1.0.0 · generada el ${esc(fecha)} con pruebas automáticas</p>
<div class="cifra"><div><strong>${porcentaje} %</strong>requerimientos funcionales aprobados (${rfAprobados} de ${rf.length})</div>
<div><strong>${casosOk} / ${totalCasos}</strong>casos de prueba aprobados</div></div>
<table><thead><tr><th>ID</th><th>Requerimiento</th><th>Casos de prueba</th><th>Estado</th></tr></thead><tbody>
${filas
  .map(
    (f) => `<tr><td>${f.id}</td><td>${esc(f.nombre)}</td><td><ul>${[...f.unitarias, ...f.e2e]
      .map((c) => `<li class="${c.ok ? '' : 'mal'}">${c.ok ? '✓' : '✗'} ${esc(c.titulo.replace(/^.*?› /, '').replace(/^(RF\d\d|RNF\d\d|NAV) · /, ''))} <small>(${c.tipo.toLowerCase()})</small></li>`)
      .join('')}</ul></td><td class="${f.estado === 'Aprobado' ? 'ok' : 'mal'}">${f.estado}</td></tr>`,
  )
  .join('\n')}
</tbody></table></main></body></html>`;
await writeFile('reportes/matriz-validacion.html', html);

console.log(`\nRequerimientos funcionales aprobados: ${rfAprobados}/${rf.length} (${porcentaje} %). Casos: ${casosOk}/${totalCasos}.`);
for (const f of filas) console.log(`  ${f.estado === 'Aprobado' ? '✓' : '✗'} ${f.id.padEnd(5)} ${f.nombre} (${f.aprobados}/${f.total})`);
if (casosOk !== totalCasos || filas.some((f) => f.estado !== 'Aprobado')) process.exit(1);
