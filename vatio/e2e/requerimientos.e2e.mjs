// Pruebas de extremo a extremo: validan cada requerimiento funcional (RF) y los no funcionales
// verificables en la app compilada, usándola como lo haría una persona.
// Ejecutar con: npm run test:e2e   (requiere antes: npx ng build)
import { after, afterEach, before, describe, test } from 'node:test';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  DATOS,
  configurarHogar,
  importarCsv,
  iniciarNavegador,
  iniciarServidor,
  ir,
  notificaciones,
  nuevaSesion,
  numero,
  registrarLectura,
  texto,
} from './ayudas.mjs';

let srv;
let navegador;
const sesiones = [];

before(async () => {
  srv = await iniciarServidor();
  navegador = await iniciarNavegador();
});

after(async () => {
  for (const s of sesiones) await s.contexto.close();
  await navegador?.close();
  srv?.cerrar();
});

async function sesion() {
  const s = await nuevaSesion(navegador, srv.url);
  sesiones.push(s);
  return s;
}

// Si una prueba falla, guarda una captura de la pantalla en reportes/fallas/ para revisarla.
afterEach(async (t) => {
  const s = sesiones.at(-1);
  if (t.passed === false && s) {
    await mkdir('reportes/fallas', { recursive: true });
    const nombre = t.name.replace(/[^\w]+/g, '-').slice(0, 60);
    await s.page.screenshot({ path: `reportes/fallas/${nombre}.png` }).catch(() => undefined);
  }
  for (const x of sesiones.splice(0)) await x.contexto.close();
});

/** Espera hasta que un campo tenga el valor esperado. */
async function esperarValor(campo, esperado) {
  for (let i = 0; i < 50 && (await campo.inputValue()) !== esperado; i++) await new Promise((ok) => setTimeout(ok, 100));
  assert.equal(await campo.inputValue(), esperado);
}

/** Espera hasta que el texto del selector cumpla la expresión (la pantalla se actualiza de forma asíncrona). */
async function esperarTexto(page, selector, regex) {
  await page.waitForFunction(
    ([sel, fuente, banderas]) => {
      const el = document.querySelector(sel);
      return !!el && new RegExp(fuente, banderas).test(el.textContent.replace(/\s+/g, ' '));
    },
    [selector, regex.source, regex.flags],
    { timeout: 5000 },
  );
  return texto(page, selector);
}

/** Hogar configurado el 24 de noviembre con lectura 4.560 y el respaldo de seis meses importado. */
async function hogarConHistorial(opciones = {}) {
  const s = await sesion();
  await configurarHogar(s.page, srv.url, { lectura: 4560, ...opciones });
  await importarCsv(s.page, srv.url, 'respaldo-6-meses.csv');
  await s.page.getByText(/Se importaron/).waitFor();
  s.avisosImportacion = await notificaciones(s.page);
  await s.page.getByRole('tab', { name: 'Inicio' }).click();
  await s.page.locator('[data-test=estado]').waitFor();
  await s.page.waitForTimeout(500);
  return s;
}

async function esperarNotificacion(page, titulo) {
  await page.waitForFunction((t) => window.__notificaciones.some((n) => n.titulo.includes(t)), titulo, { timeout: 5000 });
}

describe('RF01 · Configuración inicial', () => {
  test('RF01 · valida los datos y guarda la configuración del hogar', async () => {
    const { page, errores } = await sesion();
    await ir(page, srv.url, '/');
    await page.getByRole('button', { name: 'Configurar mi hogar' }).click();
    await page.getByRole('button', { name: 'Continuar' }).click();
    assert.match(await texto(page, '.error'), /tarifa del kWh/);
    await page.getByLabel('Tarifa del kWh ($)').fill('900');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.getByRole('button', { name: 'Empezar a medir' }).click();
    assert.match(await texto(page, '.error'), /lectura que marca hoy/);
    await page.getByLabel('Lectura actual del medidor (kWh)').fill('4521');
    await page.getByRole('button', { name: 'Empezar a medir' }).click();
    await page.waitForURL('**/tabs/inicio');
    await page.reload();
    await page.waitForTimeout(800);
    assert.ok(page.url().endsWith('/tabs/inicio'), 'la configuración debe persistir al recargar');
    assert.match(await texto(page, '[data-test=consumo]'), /de 130 kWh/);
    assert.deepEqual(errores, []);
  });

  test('RF01 · sugiere el consumo de subsistencia según la altitud', async () => {
    const { page } = await sesion();
    await ir(page, srv.url, '/');
    await page.getByRole('button', { name: 'Configurar mi hogar' }).click();
    await page.getByLabel('Tarifa del kWh ($)').fill('750');
    await page.locator('ion-segment-button[value=baja]').click();
    await esperarTexto(page, '.ayuda', /173 kWh/);
    await page.getByRole('button', { name: 'Continuar' }).click();
    assert.equal(await page.getByLabel('¿Cuántos kWh quieres gastar al mes?').inputValue(), '173');
  });
});

describe('RF02 · Registrar lectura manual', () => {
  test('RF02 · guarda una lectura y rechaza una menor que la anterior', async () => {
    const { page } = await sesion();
    await configurarHogar(page, srv.url, { lectura: 4521 });
    await registrarLectura(page, 4500);
    assert.match(await texto(page, '.error'), /no puede ser menor que la anterior \(4521 kWh\)/);
    await page.getByLabel('Lectura del medidor (kWh)').fill('4561');
    await page.getByRole('button', { name: 'Guardar lectura' }).click();
    await page.waitForURL('**/tabs/inicio');
    await ir(page, srv.url, '/tabs/historial');
    assert.equal(await page.locator('[data-test=lectura]').count(), 2);
    assert.match(await texto(page, '[data-test=lectura]'), /4\.561 kWh/);
  });

  test('RF02 · rechaza una lectura mayor que una posterior ya registrada', async () => {
    const { page } = await hogarConHistorial();
    await ir(page, srv.url, '/tabs/historial');
    await page.locator('[data-test=lectura]', { hasText: '4.497 kWh' }).click();
    await page.getByLabel('Lectura del medidor (kWh)').fill('4600');
    await page.getByRole('button', { name: 'Guardar lectura' }).click();
    assert.match(await texto(page, '.error'), /no puede ser mayor que la siguiente/);
  });
});

describe('RF03 · Registrar lectura con foto', () => {
  test('RF03 · adjunta la foto del medidor y la conserva con la lectura', async () => {
    const { page } = await sesion();
    await configurarHogar(page, srv.url, { lectura: 4521 });
    await page.getByRole('button', { name: 'Registrar lectura' }).last().click();
    const [selector] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Galería' }).click()]);
    await selector.setFiles(join(DATOS, 'foto-medidor.jpg'));
    await page.locator('[data-test=foto]').waitFor();
    await page.getByLabel('Lectura del medidor (kWh)').fill('4530');
    await page.getByRole('button', { name: 'Guardar lectura' }).click();
    await page.waitForURL('**/tabs/inicio');
    await ir(page, srv.url, '/tabs/historial');
    assert.match(await texto(page, '[data-test=lectura]'), /con foto/);
    await page.locator('[data-test=lectura]').first().click();
    await page.locator('[data-test=foto]').waitFor();
    const src = await page.locator('[data-test=foto]').getAttribute('src');
    assert.ok(src && src.length > 100, 'la foto se recupera del almacenamiento');
  });

  test('RF03 · el botón Cámara abre la captura de imagen', async () => {
    const { page } = await sesion();
    await configurarHogar(page, srv.url);
    await page.getByRole('button', { name: 'Registrar lectura' }).last().click();
    const [selector] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Cámara' }).click()]);
    assert.ok(selector, 'se abre la captura (en Android, la cámara del teléfono)');
  });
});

describe('RF04 · Calcular consumo', () => {
  test('RF04 · muestra el consumo entre lecturas y el acumulado del periodo', async () => {
    const { page } = await sesion();
    await configurarHogar(page, srv.url, { lectura: 4521 });
    await page.getByRole('button', { name: 'Registrar lectura' }).last().click();
    await page.getByLabel('Lectura del medidor (kWh)').fill('4561');
    await esperarTexto(page, '[data-test=consumo-desde]', /\+40 kWh desde la lectura anterior/);
    await page.getByRole('button', { name: 'Guardar lectura' }).click();
    await page.waitForURL('**/tabs/inicio');
    await page.waitForTimeout(500);
    assert.match(await texto(page, '[data-test=consumo]'), /^40 de 130 kWh/);
  });
});

describe('RF05 · Definir límite mensual', () => {
  test('RF05 · ajusta el límite con botones, sugerencias o escribiéndolo', async () => {
    const { page } = await sesion();
    await configurarHogar(page, srv.url);
    await ir(page, srv.url, '/tabs/limite');
    const valor = page.getByLabel('Límite en kWh');
    await page.getByRole('button', { name: 'Sumar 5 kWh' }).click();
    await page.getByRole('button', { name: 'Sumar 5 kWh' }).click();
    await esperarValor(valor, '140');
    await page.getByText('Subsistencia: 130 kWh').click();
    await esperarValor(valor, '130');
    await valor.fill('150');
    await page.getByRole('button', { name: 'Guardar límite' }).click();
    await page.getByText('Límite guardado: 150 kWh').waitFor();
    await page.reload();
    await ir(page, srv.url, '/tabs/inicio');
    assert.match(await texto(page, '[data-test=consumo]'), /de 150 kWh/);
  });

  test('RF05 · sugiere el promedio de los periodos anteriores', async () => {
    const { page } = await hogarConHistorial();
    await ir(page, srv.url, '/tabs/limite');
    const chip = page.locator('ion-chip', { hasText: 'Tu promedio' });
    const promedio = numero(await chip.innerText());
    assert.ok(promedio >= 120 && promedio <= 135, `promedio razonable: ${promedio}`);
  });
});

describe('RF06 · Avisos por límite', () => {
  test('RF06 · avisa al llegar al 80 % y al 100 %, una sola vez por periodo', async () => {
    const { page } = await sesion();
    await configurarHogar(page, srv.url, { lectura: 4521, limite: 130 });
    await registrarLectura(page, 4631); // +110 kWh = 85 %
    await page.waitForURL('**/tabs/inicio');
    await esperarNotificacion(page, 'Llegaste al 85 % de tu límite');
    assert.match(await texto(page, '[data-test=estado]'), /Llevas el 85 % de tu límite/);
    await registrarLectura(page, 4661); // +140 kWh = 108 %
    await page.waitForURL('**/tabs/inicio');
    await esperarNotificacion(page, 'Superaste tu límite mensual');
    assert.match(await texto(page, '[data-test=estado]'), /Superaste tu límite por 10 kWh/);
    await registrarLectura(page, 4665);
    await page.waitForURL('**/tabs/inicio');
    await page.waitForTimeout(1500);
    const n = await notificaciones(page);
    assert.equal(n.filter((x) => x.titulo.includes('Superaste')).length, 1, 'no repite el aviso del 100 %');
  });

  test('RF06 · no avisa si la persona desactivó el aviso del 80 %', async () => {
    const { page } = await sesion();
    await configurarHogar(page, srv.url, { lectura: 4521, limite: 130 });
    await ir(page, srv.url, '/tabs/limite');
    await page.locator('ion-toggle', { hasText: 'Al llegar al 80 %' }).click();
    await page.getByRole('button', { name: 'Guardar límite' }).click();
    await ir(page, srv.url, '/tabs/inicio');
    await registrarLectura(page, 4631);
    await page.waitForURL('**/tabs/inicio');
    await page.waitForTimeout(1800);
    assert.equal((await notificaciones(page)).length, 0);
  });
});

describe('RF07 · Alerta anticipada por proyección', () => {
  test('RF07 · avisa cuando la proyección supera el límite e indica el margen diario', async () => {
    const { page, avisosImportacion } = await hogarConHistorial();
    assert.ok(
      avisosImportacion.some((n) => n.titulo === 'A este ritmo superarás tu límite'),
      JSON.stringify(avisosImportacion),
    );
    const estado = await texto(page, '[data-test=estado]');
    assert.match(estado, /Proyección: \d+ kWh/);
    assert.match(estado, /gasta hasta [\d,]+ kWh por día/);
    assert.ok(numero(estado.split('Proyección:')[1]) > 130);
  });

  test('RF07 · no proyecta con menos de un día de lecturas', async () => {
    const { page } = await sesion();
    await configurarHogar(page, srv.url, { lectura: 4521 });
    await registrarLectura(page, 4531);
    await page.waitForURL('**/tabs/inicio');
    assert.match(await texto(page, '[data-test=estado]'), /Aún no hay proyección/);
  });
});

describe('RF08 · Proyectar valor de la factura', () => {
  test('RF08 · la factura proyectada es la proyección por la tarifa', async () => {
    const { page } = await hogarConHistorial({ tarifa: 900 });
    const proyeccion = numero((await texto(page, '[data-test=estado]')).split('Proyección:')[1]);
    const factura = numero(await texto(page, '[data-test=factura]'));
    assert.ok(Math.abs(factura - proyeccion * 900) <= 450, `factura ${factura} ≈ ${proyeccion} × 900`);
  });
});

describe('RF09 · Historial con gráficas', () => {
  test('RF09 · grafica el consumo por mes, semana y día con la referencia del límite', async () => {
    const { page } = await hogarConHistorial();
    await ir(page, srv.url, '/tabs/historial');
    const barras = page.locator('app-grafica-barras rect');
    assert.equal(await barras.count(), 6);
    const ago = page.locator('rect[data-etiqueta=Ago]');
    assert.equal(await ago.getAttribute('class'), 'excede');
    assert.ok(Number(await ago.getAttribute('data-valor')) > 130);
    assert.equal(await page.locator('rect[data-etiqueta=Nov]').getAttribute('class'), 'actual-barra');
    const sep = Number(await page.locator('rect[data-etiqueta=Sep]').getAttribute('data-valor'));
    assert.ok(sep > 115 && sep < 130, `septiembre ≈ 123 kWh: ${sep}`);
    await page.getByText('Límite 130 kWh').waitFor();
    await page.locator('ion-segment-button', { hasText: 'Semana' }).click();
    await page.waitForTimeout(400);
    assert.equal(await barras.count(), 8);
    await page.locator('ion-segment-button', { hasText: 'Día' }).click();
    await page.waitForTimeout(400);
    assert.equal(await barras.count(), 14);
    await page.getByText('Meta diaria 4.3 kWh').waitFor();
    await page.getByText('Noviembre de 2026').waitFor();
  });
});

describe('RF10 · Editar y eliminar lecturas', () => {
  test('RF10 · corrige una lectura y luego la elimina', async () => {
    const { page } = await hogarConHistorial();
    await ir(page, srv.url, '/tabs/historial');
    const total = await page.locator('[data-test=lectura]').count();
    await page.locator('[data-test=lectura]', { hasText: '4.497 kWh' }).click();
    await page.getByLabel('Lectura del medidor (kWh)').fill('4500');
    await page.getByRole('button', { name: 'Guardar lectura' }).click();
    await page.waitForURL('**/tabs/historial');
    await page.locator('[data-test=lectura]', { hasText: '4.500 kWh' }).click();
    await page.getByRole('button', { name: 'Eliminar lectura' }).click();
    await page.locator('ion-alert button', { hasText: 'Eliminar' }).click();
    await page.waitForURL('**/tabs/historial');
    await page.waitForTimeout(500);
    assert.equal(await page.locator('[data-test=lectura]').count(), total - 1);
    assert.equal(await page.locator('[data-test=lectura]', { hasText: '4.500 kWh' }).count(), 0);
  });
});

describe('RF11 · Calculadora por electrodoméstico', () => {
  test('RF11 · calcula, ordena, edita y elimina electrodomésticos', async () => {
    const { page } = await sesion();
    await configurarHogar(page, srv.url, { tarifa: 900 });
    await ir(page, srv.url, '/tabs/equipos');
    const agregar = async (nombre, w, h) => {
      await page.getByRole('button', { name: 'Agregar electrodoméstico' }).click();
      await page.waitForURL('**/equipo/nuevo');
      await page.getByLabel('Nombre').fill(nombre);
      await page.getByLabel('Potencia (W)').fill(String(w));
      await page.getByLabel('Horas de uso al día').fill(String(h));
    };
    await agregar('', 150, 8);
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    assert.match(await texto(page, '.error'), /nombre del electrodoméstico/);
    await page.getByLabel('Nombre').fill('Ducha eléctrica');
    await page.getByLabel('Potencia (W)').fill('3500');
    await page.getByLabel('Horas de uso al día').fill('0.3');
    await esperarTexto(page, '[data-test=kwh-equipo]', /31,5 kWh al mes/);
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await page.waitForURL('**/tabs/equipos');
    await agregar('Nevera', 150, 24);
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await page.waitForURL('**/tabs/equipos');
    await page.waitForTimeout(400);
    const filas = page.locator('[data-test=equipo]');
    assert.match(await filas.nth(0).innerText(), /Nevera[\s\S]*108 kWh[\s\S]*\$ 97\.200/);
    assert.match(await filas.nth(1).innerText(), /Ducha eléctrica[\s\S]*31,5 kWh/);
    assert.match(await texto(page, '[data-test=total-equipos]'), /139,5 kWh al mes/);
    await filas.nth(0).click();
    await page.getByLabel('Horas de uso al día').fill('8');
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await page.waitForURL('**/tabs/equipos');
    await page.waitForTimeout(400);
    assert.match(await filas.nth(0).innerText(), /Nevera[\s\S]*36 kWh/);
    await filas.nth(0).click();
    await page.getByRole('button', { name: 'Eliminar' }).click();
    await page.waitForURL('**/tabs/equipos');
    await page.waitForTimeout(400);
    assert.equal(await filas.count(), 1);
  });
});

describe('RF12 · Recordatorio de lectura', () => {
  test('RF12 · programa el recordatorio semanal o diario y lo conserva', async () => {
    const { page } = await sesion();
    await configurarHogar(page, srv.url);
    await ir(page, srv.url, '/tabs/ajustes');
    await page.locator('ion-toggle', { hasText: 'Recordarme registrar la lectura' }).click();
    await page.waitForTimeout(400);
    await esperarTexto(page, '[data-test=proximo-recordatorio]', /lunes 30 de noviembre, 7:00/);
    await page.locator('ion-select', { hasText: 'Frecuencia' }).click();
    await page.locator('ion-popover').getByText('Cada día, 7:00 p. m.').click();
    await page.waitForTimeout(600);
    await esperarTexto(page, '[data-test=proximo-recordatorio]', /martes 24 de noviembre, 7:00/);
    await page.reload();
    await page.waitForTimeout(1000);
    assert.match(await texto(page, '[data-test=proximo-recordatorio]'), /martes 24 de noviembre/);
  });
});

describe('RF13 · Editar configuración', () => {
  test('RF13 · cambiar la tarifa y el periodo actualiza los cálculos', async () => {
    const { page } = await hogarConHistorial({ tarifa: 900 });
    const antes = numero(await texto(page, '[data-test=factura]'));
    await ir(page, srv.url, '/tabs/ajustes');
    const tarifa = page.getByLabel('Tarifa del kWh ($)');
    await tarifa.fill('1000');
    await tarifa.blur();
    await page.waitForTimeout(400);
    await page.locator('ion-select', { hasText: 'Inicio del periodo' }).click();
    await page.locator('ion-action-sheet button', { hasText: /^Día 15$/ }).click();
    await page.waitForTimeout(600);
    await ir(page, srv.url, '/tabs/inicio');
    assert.match(await texto(page, '.factura'), /Tarifa \$ 1\.000\/kWh/);
    assert.match(await texto(page, '.periodo'), /15 nov – 14 dic/);
    const despues = numero(await texto(page, '[data-test=factura]'));
    assert.notEqual(despues, antes);
  });
});

describe('RF14 · Exportar datos', () => {
  test('RF14 · exporta todas las lecturas a CSV', async () => {
    const { page } = await hogarConHistorial();
    await ir(page, srv.url, '/tabs/ajustes');
    const [descarga] = await Promise.all([page.waitForEvent('download'), page.getByText('Exportar lecturas (CSV)').click()]);
    assert.match(descarga.suggestedFilename(), /^vatio-lecturas-\d{4}-\d{2}-\d{2}\.csv$/);
    const lineas = (await readFile(await descarga.path(), 'utf8')).trim().split('\n');
    assert.equal(lineas[0], 'fecha,lectura_kwh,consumo_desde_anterior_kwh');
    assert.equal(lineas.length, 61);
    assert.match(lineas.at(-1), /^2026-11-24 10:00:\d\d,4560,21\.0$/);
  });
});

describe('RF15 · Importar datos', () => {
  test('RF15 · importa un respaldo y no duplica lecturas', async () => {
    const { page } = await sesion();
    await configurarHogar(page, srv.url, { lectura: 4560 });
    await importarCsv(page, srv.url, 'respaldo-6-meses.csv');
    await page.getByText('Se importaron 59 lecturas').waitFor();
    await page.waitForTimeout(2500);
    await importarCsv(page, srv.url, 'respaldo-6-meses.csv');
    await page.getByText('Se importaron 0 lecturas').waitFor();
    await ir(page, srv.url, '/tabs/historial');
    assert.equal(await page.locator('[data-test=lectura]').count(), 60);
  });

  test('RF15 · rechaza archivos con errores y explica la línea', async () => {
    const { page } = await sesion();
    await configurarHogar(page, srv.url, { lectura: 4560 });
    await importarCsv(page, srv.url, 'invalido.csv');
    const alerta = page.locator('ion-alert');
    await alerta.getByText('No se pudo importar').waitFor();
    assert.match(await alerta.innerText(), /Línea 3/);
    await alerta.getByRole('button', { name: 'Entendido' }).click();
    await importarCsv(page, srv.url, 'retrocede.csv');
    await page.locator('ion-alert').getByText(/retrocede/).waitFor();
    await ir(page, srv.url, '/tabs/historial');
    assert.equal(await page.locator('[data-test=lectura]').count(), 1);
  });
});

describe('Flujo de navegación', () => {
  test('NAV · se llega a las ocho pantallas del diseño', async () => {
    const { page, errores } = await sesion();
    await configurarHogar(page, srv.url);
    for (const [pestana, titulo] of [
      ['Historial', 'Historial'],
      ['Límite', 'Límite mensual'],
      ['Equipos', 'Electrodomésticos'],
      ['Ajustes', 'Ajustes'],
    ]) {
      await page.getByRole('tab', { name: pestana }).click();
      await page.locator('ion-title', { hasText: titulo }).first().waitFor();
    }
    await page.getByRole('tab', { name: 'Inicio' }).click();
    await page.getByRole('button', { name: 'Registrar lectura' }).last().click();
    await page.locator('ion-title', { hasText: 'Nueva lectura' }).waitFor();
    assert.deepEqual(errores, []);
  });
});

describe('Requerimientos no funcionales', () => {
  test('RNF02 · funciona sin conexión a internet', async () => {
    const { page, contexto } = await sesion();
    await configurarHogar(page, srv.url, { lectura: 4521 });
    await contexto.setOffline(true);
    await registrarLectura(page, 4541);
    await page.waitForURL('**/tabs/inicio');
    await page.waitForTimeout(400);
    assert.match(await texto(page, '[data-test=consumo]'), /^20 de 130 kWh/);
    await page.getByRole('tab', { name: 'Historial' }).click();
    await page.locator('[data-test=lectura]').first().waitFor();
    await contexto.setOffline(false);
  });

  test('RNF03 · no envía datos a servidores externos', async () => {
    const { page, externas } = await hogarConHistorial();
    await registrarLectura(page, 4570);
    await page.waitForURL('**/tabs/inicio');
    for (const ruta of ['/tabs/historial', '/tabs/limite', '/tabs/equipos', '/tabs/ajustes']) await ir(page, srv.url, ruta);
    assert.deepEqual(externas, []);
  });

  test('RNF06 · registrar una lectura toma dos toques desde el Inicio', async () => {
    const { page } = await sesion();
    await configurarHogar(page, srv.url, { lectura: 4521 });
    await page.getByRole('button', { name: 'Registrar lectura' }).last().click(); // toque 1
    await page.getByLabel('Lectura del medidor (kWh)').fill('4530');
    await page.getByRole('button', { name: 'Guardar lectura' }).click(); // toque 2
    await page.waitForURL('**/tabs/inicio');
  });
});
