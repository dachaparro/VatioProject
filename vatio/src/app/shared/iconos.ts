/** Ícono para un electrodoméstico según su nombre (RF11). */
export function iconoEquipo(nombre: string): string {
  const n = nombre
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
  const reglas: [RegExp, string][] = [
    [/nevera|refri|congelador|freezer/, 'snow-outline'],
    [/ducha|calentador|termo/, 'water-outline'],
    [/tv|televis/, 'tv-outline'],
    [/computador|portatil|laptop|pc/, 'laptop-outline'],
    [/lavadora|secadora/, 'shirt-outline'],
    [/plancha/, 'shirt-outline'],
    [/microondas|horno|estufa|olla|cafetera|licuadora|freidora/, 'restaurant-outline'],
    [/bombillo|foco|lampara|luz|luces/, 'bulb-outline'],
    [/ventilador|aire/, 'thermometer-outline'],
    [/celular|cargador|router|modem|wifi/, 'phone-portrait-outline'],
    [/consola|juego|play|xbox/, 'game-controller-outline'],
  ];
  return reglas.find(([r]) => r.test(n))?.[1] ?? 'flash-outline';
}
