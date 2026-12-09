import { describe, expect, it } from 'vitest';
import { generarCsv, parsearCsv, unirLecturas } from './csv';
import { Lectura } from './models';

const l = (fecha: string, valor: number): Lectura => ({ id: fecha, fecha, valor });

describe('RF14 · Exportar datos', () => {
  it('genera el CSV con encabezado y el consumo entre lecturas', () => {
    const csv = generarCsv([l('2026-11-01T07:30:00', 4400), l('2026-11-04T07:30:00', 4414)]);
    expect(csv.split('\n')).toEqual([
      'fecha,lectura_kwh,consumo_desde_anterior_kwh',
      '2026-11-01 07:30:00,4400,',
      '2026-11-04 07:30:00,4414,14.0',
    ]);
  });
});

describe('RF15 · Importar datos', () => {
  it('lee el CSV que exporta la app (ida y vuelta)', () => {
    const original = [l('2026-11-01T07:30:00', 4400), l('2026-11-04T07:30:00', 4414.5)];
    const { lecturas, errores } = parsearCsv(generarCsv(original));
    expect(errores).toEqual([]);
    expect(lecturas.map((x) => [x.fecha, x.valor])).toEqual([
      ['2026-11-01T07:30:00', 4400],
      ['2026-11-04T07:30:00', 4414.5],
    ]);
  });

  it('acepta punto y coma, coma decimal y fechas sin segundos', () => {
    const { lecturas, errores } = parsearCsv('fecha;lectura\n2026-11-04 07:30;4414,5\n2026-11-01;4400');
    expect(errores).toEqual([]);
    expect(lecturas.map((x) => x.valor)).toEqual([4400, 4414.5]);
    expect(lecturas[0].fecha).toBe('2026-11-01T00:00:00');
  });

  it('reporta cada fila inválida con su número de línea', () => {
    const { lecturas, errores } = parsearCsv('fecha,lectura\n2026-11-01 07:30,4400\n2026-13-05 07:30,4420\n2026-11-10 07:30,abc');
    expect(lecturas).toHaveLength(1);
    expect(errores).toHaveLength(2);
    expect(errores[0]).toContain('Línea 3');
    expect(errores[1]).toContain('Línea 4');
  });

  it('une sin duplicar fechas y rechaza un medidor que retrocede', () => {
    const actuales = [l('2026-11-10T07:30:00', 4450)];
    const ok = unirLecturas(actuales, [l('2026-11-01T07:30:00', 4400), l('2026-11-10T07:30:00', 4450)]);
    expect(ok.agregadas).toBe(1);
    expect(ok.lista).toHaveLength(2);
    const mal = unirLecturas(actuales, [l('2026-11-12T07:30:00', 100)]);
    expect(mal.error).toContain('retrocede');
    expect(mal.lista).toBe(actuales);
  });
});
