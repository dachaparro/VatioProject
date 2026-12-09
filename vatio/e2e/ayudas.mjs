// Utilidades compartidas por las pruebas de extremo a extremo de Vatio.
// Sirven la app compilada (dist/) en un servidor local y la abren en Chromium
// con tamaño de teléfono, una fecha fija y notificaciones simuladas.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const RAIZ = resolve(process.env.VATIO_DIST ?? 'dist/vatio/browser');
export const DATOS = resolve('e2e/datos');

/** Fecha de referencia de las pruebas: martes 24 de noviembre de 2026, 10:00 a. m. (Bogotá). */
export const AHORA = new Date('2026-11-24T10:00:00-05:00');

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
};

/** Servidor estático con respaldo a index.html (rutas de Angular). */
export async function iniciarServidor() {
  const server = createServer(async (req, res) => {
    const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let archivo = join(RAIZ, ruta);
    try {
      if (!(await stat(archivo)).isFile()) throw new Error();
    } catch {
      archivo = join(RAIZ, 'index.html');
    }
    res.writeHead(200, { 'content-type': TIPOS[extname(archivo)] ?? 'application/octet-stream' });
    res.end(await readFile(archivo));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}`, cerrar: () => server.close() };
}

export async function iniciarNavegador() {
  return chromium.launch();
}

/**
 * Abre una sesión limpia (sin datos guardados) con tamaño de teléfono, zona horaria de Bogotá,
 * reloj que arranca en AHORA y un sustituto de la API de notificaciones que las registra.
 */
export async function nuevaSesion(navegador, base) {
  const contexto = await navegador.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    acceptDownloads: true,
  });
  const externas = [];
  contexto.on('request', (r) => {
    if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) externas.push(r.url());
  });
  const page = await contexto.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e)));
  await page.clock.install({ time: AHORA });
  await page.clock.resume();
  await page.addInitScript(() => {
    window.__notificaciones = [];
    class NotificacionSimulada {
      static permission = 'granted';
      static async requestPermission() {
        return 'granted';
      }
      constructor(titulo, opciones = {}) {
        this.title = titulo;
        this.body = opciones.body;
        this.tag = opciones.tag;
        if (titulo) window.__notificaciones.push({ titulo, cuerpo: opciones.body ?? '' });
      }
      close() {}
      addEventListener() {}
      removeEventListener() {}
    }
    window.Notification = NotificacionSimulada;
  });
  return { contexto, page, errores, externas };
}

export async function ir(page, base, ruta) {
  await page.goto(base + ruta);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
}

/** Completa la configuración inicial con datos reales de un hogar (RF01). */
export async function configurarHogar(page, base, { tarifa = 900, dia = 1, lectura = 4521, limite = 130 } = {}) {
  await ir(page, base, '/');
  await page.getByRole('button', { name: 'Configurar mi hogar' }).click();
  await page.getByLabel('Tarifa del kWh ($)').fill(String(tarifa));
  if (dia !== 1) {
    await page.getByText('Día 1 de cada mes').click();
    await page.getByRole('button', { name: `Día ${dia} de cada mes` }).click();
  }
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByLabel('Lectura actual del medidor (kWh)').fill(String(lectura));
  await page.getByLabel('¿Cuántos kWh quieres gastar al mes?').fill(String(limite));
  await page.getByRole('button', { name: 'Empezar a medir' }).click();
  await page.waitForURL('**/tabs/inicio');
  await page.waitForTimeout(600);
}

/** Registra una lectura desde el botón flotante del Inicio (RF02). */
export async function registrarLectura(page, valor) {
  await page.getByRole('button', { name: 'Registrar lectura' }).last().click();
  await page.waitForURL('**/lectura/nueva');
  await page.getByLabel('Lectura del medidor (kWh)').fill(String(valor));
  await page.getByRole('button', { name: 'Guardar lectura' }).click();
}

/** Importa un CSV desde Ajustes (RF15). */
export async function importarCsv(page, base, archivo) {
  await ir(page, base, '/tabs/ajustes');
  await page.locator('[data-test=importar]').setInputFiles(join(DATOS, archivo));
  await page.waitForTimeout(800);
}

export async function notificaciones(page) {
  return page.evaluate(() => window.__notificaciones);
}

export async function texto(page, selector) {
  return (await page.locator(selector).first().innerText()).replace(/\s+/g, ' ').trim();
}

/** Convierte "$ 124.469" o "138" en número. */
export function numero(txt) {
  const m = txt.match(/-?[\d.]+(,\d+)?/);
  return m ? Number(m[0].replace(/\./g, '').replace(',', '.')) : NaN;
}
