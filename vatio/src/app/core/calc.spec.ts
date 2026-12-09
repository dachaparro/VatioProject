import { describe, expect, it } from 'vitest';
import {
  calcularResumen,
  consumoEntre,
  especRecordatorio,
  inicioPeriodo,
  kwhEquipo,
  promedioPeriodosCompletos,
  proximoRecordatorio,
  serieDiaria,
  serieMensual,
  serieSemanal,
  siguientePeriodo,
  subsistencia,
} from './calc';
import { Config, Lectura } from './models';

const config = (extra: Partial<Config> = {}): Config => ({
  tarifa: 900,
  diaInicio: 1,
  altitudAlta: true,
  limiteKwh: 130,
  avisos: { a80: true, a100: true, proyeccion: true },
  recordatorio: { activo: false, frecuencia: 'semanal' },
  ...extra,
});

const lectura = (fecha: string, valor: number): Lectura => ({ id: fecha, fecha, valor });

describe('RF01 · Configuración inicial', () => {
  it('sugiere 130 kWh de subsistencia a 1.000 m o más y 173 kWh por debajo', () => {
    expect(subsistencia(true)).toBe(130);
    expect(subsistencia(false)).toBe(173);
  });

  it('ubica el periodo de facturación según el día de inicio', () => {
    expect(inicioPeriodo(new Date(2026, 10, 24), 1)).toEqual(new Date(2026, 10, 1));
    expect(inicioPeriodo(new Date(2026, 10, 10), 15)).toEqual(new Date(2026, 9, 15));
    expect(siguientePeriodo(new Date(2026, 9, 15), 15)).toEqual(new Date(2026, 10, 15));
  });
});

describe('RF04 · Calcular consumo', () => {
  const l = [lectura('2026-11-01T00:00:00', 1000), lectura('2026-11-11T00:00:00', 1040)];

  it('calcula los kWh entre dos lecturas', () => {
    expect(consumoEntre(l, new Date(2026, 10, 1).getTime(), new Date(2026, 10, 11).getTime())).toBe(40);
  });

  it('interpola linealmente cuando el intervalo cae entre lecturas', () => {
    expect(consumoEntre(l, new Date(2026, 10, 1).getTime(), new Date(2026, 10, 6).getTime())).toBeCloseTo(20, 6);
  });

  it('calcula el acumulado del periodo y el promedio diario', () => {
    const r = calcularResumen(config(), l, new Date(2026, 10, 11));
    expect(r.consumo).toBe(40);
    expect(r.promedioDiario).toBeCloseTo(4, 6);
    expect(r.diaActual).toBe(11);
    expect(r.diasPeriodo).toBe(30);
  });

  it('no calcula consumo con una sola lectura', () => {
    const r = calcularResumen(config(), [l[0]], new Date(2026, 10, 11));
    expect(r.sinDatos).toBe(true);
    expect(r.consumo).toBe(0);
  });
});

describe('RF06 · Avisos por límite', () => {
  it('calcula el porcentaje del límite y el exceso', () => {
    const l = [lectura('2026-11-01T00:00:00', 1000), lectura('2026-11-11T00:00:00', 1110)];
    const r = calcularResumen(config(), l, new Date(2026, 10, 11));
    expect(r.pct).toBeCloseTo(84.6, 1);
    expect(r.exceso).toBe(0);
    const r2 = calcularResumen(config(), [...l, lectura('2026-11-12T00:00:00', 1140)], new Date(2026, 10, 12));
    expect(r2.exceso).toBe(10);
  });
});

describe('RF07 · Alerta anticipada por proyección', () => {
  it('proyecta el consumo al final del periodo con el ritmo diario', () => {
    const l = [lectura('2026-11-01T00:00:00', 1000), lectura('2026-11-11T00:00:00', 1050)];
    const r = calcularResumen(config(), l, new Date(2026, 10, 11));
    // 5 kWh/día × 30 días = 150 kWh > 130 kWh
    expect(r.proyeccion).toBeCloseTo(150, 6);
    expect(r.superara).toBe(true);
    // Quedan 80 kWh para 20 días: 4 kWh por día
    expect(r.kwhDiaPermitido).toBeCloseTo(4, 6);
  });

  it('no proyecta con menos de un día de lecturas', () => {
    const l = [lectura('2026-11-11T08:00:00', 1000), lectura('2026-11-11T08:05:00', 1100)];
    const r = calcularResumen(config(), l, new Date(2026, 10, 11, 9));
    expect(r.proyeccionConfiable).toBe(false);
    expect(r.superara).toBe(false);
    expect(r.proyeccion).toBe(r.consumo);
  });
});

describe('RF08 · Proyectar valor de la factura', () => {
  it('multiplica los kWh proyectados por la tarifa', () => {
    const l = [lectura('2026-11-01T00:00:00', 1000), lectura('2026-11-11T00:00:00', 1040)];
    const r = calcularResumen(config({ tarifa: 900 }), l, new Date(2026, 10, 11));
    expect(r.proyeccion).toBeCloseTo(120, 6);
    expect(r.facturaProyectada).toBeCloseTo(108_000, 3);
    expect(r.costoActual).toBeCloseTo(36_000, 3);
  });
});

describe('RF09 · Historial con gráficas', () => {
  const l = [
    lectura('2026-09-01T00:00:00', 1000),
    lectura('2026-10-01T00:00:00', 1120),
    lectura('2026-11-01T00:00:00', 1250),
    lectura('2026-11-21T00:00:00', 1330),
  ];
  const ahora = new Date(2026, 10, 21, 12);

  it('agrupa el consumo por periodo de facturación', () => {
    const s = serieMensual(l, ahora, 1);
    expect(s).toHaveLength(6);
    expect(s.map((b) => b.etiqueta)).toEqual(['Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov']);
    expect(s[3].valor).toBeCloseTo(120, 6);
    expect(s[4].valor).toBeCloseTo(130, 6);
    expect(s[5].valor).toBeCloseTo(80, 6);
    expect(s[5].actual).toBe(true);
    expect(s[0].valor).toBeNull();
  });

  it('genera 14 barras diarias y 8 semanales', () => {
    expect(serieDiaria(l, ahora)).toHaveLength(14);
    expect(serieSemanal(l, ahora)).toHaveLength(8);
    expect(serieDiaria(l, ahora)[0].valor).toBeCloseTo(4, 6);
  });

  it('sugiere como límite el promedio de los periodos completos (RF05)', () => {
    expect(promedioPeriodosCompletos(l, ahora, 1)).toBeCloseTo(125, 6);
  });
});

describe('RF11 · Calculadora por electrodoméstico', () => {
  it('calcula potencia × horas × días ÷ 1.000', () => {
    expect(kwhEquipo({ potenciaW: 150, horasDia: 8, diasMes: 30 })).toBe(36);
    expect(kwhEquipo({ potenciaW: 3500, horasDia: 0.3, diasMes: 30 })).toBeCloseTo(31.5, 6);
  });
});

describe('RF12 · Recordatorio de lectura', () => {
  it('programa el recordatorio diario a las 7:00 p. m. y el semanal los lunes', () => {
    expect(especRecordatorio({ activo: true, frecuencia: 'diaria' })).toEqual({ hour: 19, minute: 0 });
    expect(especRecordatorio({ activo: true, frecuencia: 'semanal' })).toEqual({ weekday: 2, hour: 19, minute: 0 });
    expect(especRecordatorio({ activo: false, frecuencia: 'diaria' })).toBeNull();
  });

  it('calcula la fecha del próximo recordatorio', () => {
    const martes = new Date(2026, 10, 24, 10);
    expect(proximoRecordatorio({ activo: true, frecuencia: 'diaria' }, martes)).toEqual(new Date(2026, 10, 24, 19));
    expect(proximoRecordatorio({ activo: true, frecuencia: 'semanal' }, martes)).toEqual(new Date(2026, 10, 30, 19));
    const lunesNoche = new Date(2026, 10, 30, 20);
    expect(proximoRecordatorio({ activo: true, frecuencia: 'semanal' }, lunesNoche)).toEqual(new Date(2026, 11, 7, 19));
  });
});
