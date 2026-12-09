// Genera las imágenes fuente del ícono y la pantalla de carga a partir del logo de Vatio.
// Uso: node scripts/generar-marca.mjs && npx capacitor-assets generate --android
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

mkdirSync('assets', { recursive: true });
const COBALTO = '#2346D3';
const NOCHE = '#14245C';
const AMBAR = '#F5A300';

// Marca sin fondo en un lienzo de 64 unidades.
const marca = `
  <path d="M14 40 A18 18 0 0 1 50 40" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round"/>
  <path d="M32 40 L43.5 24.5" stroke="${AMBAR}" stroke-width="5" stroke-linecap="round"/>
  <circle cx="32" cy="40" r="5" fill="#fff"/>
  <rect x="22" y="49" width="20" height="4" rx="2" fill="#fff" opacity="0.55"/>`;

const svg = (w, h, cuerpo) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${cuerpo}</svg>`);

// Ícono completo (fondo cobalto con esquinas redondeadas lo pone el sistema).
await sharp(svg(1024, 1024, `<rect width="1024" height="1024" fill="${COBALTO}"/><g transform="translate(112 96) scale(12.5)">${marca}</g>`))
  .png().toFile('assets/icon-only.png');

// Ícono adaptativo de Android: primer plano dentro de la zona segura (66 %) y fondo liso.
await sharp(svg(1024, 1024, `<g transform="translate(240 224) scale(8.5)">${marca}</g>`)).png().toFile('assets/icon-foreground.png');
await sharp(svg(1024, 1024, `<rect width="1024" height="1024" fill="${COBALTO}"/>`)).png().toFile('assets/icon-background.png');

// Pantalla de carga: marca y nombre sobre azul noche.
const splash = (fondo) =>
  svg(2732, 2732, `<rect width="2732" height="2732" fill="${fondo}"/>
    <g transform="translate(1046 980) scale(10)"><rect width="64" height="64" rx="15" fill="${COBALTO}"/>${marca}</g>
    <text x="1366" y="1840" text-anchor="middle" font-family="Archivo, Arial, sans-serif" font-size="150" font-weight="700" fill="#fff">Vatio</text>`);
await sharp(splash(NOCHE)).png().toFile('assets/splash.png');
await sharp(splash('#0D1330')).png().toFile('assets/splash-dark.png');
console.log('Imágenes de marca generadas en assets/');
