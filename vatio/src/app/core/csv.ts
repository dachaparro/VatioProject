import { Lectura } from './models';
import { nuevoId, tiempo } from './calc';

/** Encabezado del archivo CSV de respaldo (RF14, RF15). */
export const ENCABEZADO_CSV = 'fecha,lectura_kwh,consumo_desde_anterior_kwh';

/** Genera el CSV de lecturas con el consumo entre cada par (RF14). */
export function generarCsv(lecturas: Lectura[]): string {
  const filas = [ENCABEZADO_CSV];
  let anterior: Lectura | undefined;
  for (const l of lecturas) {
    const consumo = anterior ? (l.valor - anterior.valor).toFixed(1) : '';
    filas.push(`${l.fecha.replace('T', ' ')},${l.valor},${consumo}`);
    anterior = l;
  }
  return filas.join('\n');
}

export interface ResultadoImportacion {
  lecturas: Lectura[];
  errores: string[];
}

const FECHA = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/;

/**
 * Lee un CSV exportado por Vatio (o escrito a mano con columnas fecha,lectura_kwh) (RF15).
 * Acepta coma o punto y coma como separador. Devuelve las lecturas válidas ordenadas
 * y un error por cada fila que no se pudo leer, con su número de línea.
 */
export function parsearCsv(texto: string): ResultadoImportacion {
  const lineas = texto.replace(/^﻿/, '').split(/\r?\n/);
  const lecturas: Lectura[] = [];
  const errores: string[] = [];

  lineas.forEach((cruda, i) => {
    const linea = cruda.trim();
    if (!linea) return;
    const sep = linea.includes(';') ? ';' : ',';
    const [fechaTxt = '', valorTxt = ''] = linea.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (i === 0 && !FECHA.test(fechaTxt)) return; // encabezado

    const m = FECHA.exec(fechaTxt);
    if (!m) {
      errores.push(`Línea ${i + 1}: la fecha "${fechaTxt}" no tiene el formato AAAA-MM-DD HH:MM.`);
      return;
    }
    const [, a, mes, d, h = '00', min = '00', s = '00'] = m;
    const fecha = new Date(+a, +mes - 1, +d, +h, +min, +s);
    if (fecha.getMonth() !== +mes - 1 || fecha.getDate() !== +d) {
      errores.push(`Línea ${i + 1}: la fecha "${fechaTxt}" no existe.`);
      return;
    }
    const valor = Number(valorTxt.replace(',', '.'));
    if (valorTxt === '' || !Number.isFinite(valor) || valor < 0) {
      errores.push(`Línea ${i + 1}: la lectura "${valorTxt}" no es un número válido.`);
      return;
    }
    lecturas.push({ id: nuevoId(), fecha: `${a}-${mes}-${d}T${h}:${min}:${s}`, valor });
  });

  lecturas.sort((x, y) => tiempo(x) - tiempo(y));
  return { lecturas, errores };
}

/**
 * Une las lecturas importadas con las existentes, sin duplicar fechas, y verifica que el
 * medidor nunca retroceda. Devuelve la lista final o el primer conflicto encontrado.
 */
export function unirLecturas(actuales: Lectura[], nuevas: Lectura[]): { lista: Lectura[]; agregadas: number; error?: string } {
  const porFecha = new Map(actuales.map((l) => [l.fecha, l]));
  let agregadas = 0;
  for (const n of nuevas) {
    if (!porFecha.has(n.fecha)) {
      porFecha.set(n.fecha, n);
      agregadas++;
    }
  }
  const lista = [...porFecha.values()].sort((x, y) => tiempo(x) - tiempo(y));
  for (let i = 1; i < lista.length; i++) {
    if (lista[i].valor < lista[i - 1].valor) {
      const f = (l: Lectura) => l.fecha.replace('T', ' ').slice(0, 16);
      return {
        lista: actuales,
        agregadas: 0,
        error: `El medidor retrocede entre ${f(lista[i - 1])} (${lista[i - 1].valor} kWh) y ${f(lista[i])} (${lista[i].valor} kWh). Revisa el archivo.`,
      };
    }
  }
  return { lista, agregadas };
}
