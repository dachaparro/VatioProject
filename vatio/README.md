# Vatio — control del consumo eléctrico del hogar

Aplicación móvil híbrida construida con **Ionic 8 + Angular 19 + Capacitor 7** para el módulo
Énfasis en programación móvil (Politécnico Grancolombiano). Versión 1.0.0, entrega final.

La persona registra las lecturas de su medidor (con foto opcional), define un **límite mensual de kWh**
y recibe avisos al llegar al 80 % y al 100 % del límite, o antes, cuando la proyección indica que lo
superará. También estima la factura, muestra el historial en gráficas y calcula cuánto consume cada
electrodoméstico. Todos los datos se guardan solo en el teléfono.

## Requisitos

- Node.js 20 o superior
- Para compilar el APK en tu computador: Android Studio (incluye el SDK) y Java 21

## Ejecutar en el navegador

```bash
npm install
npx ng serve
```

Abrir http://localhost:4200.

## Pruebas y matriz de validación

Cada requerimiento funcional tiene pruebas automáticas:

- **Unitarias** (`src/app/core/*.spec.ts`, con Vitest): cálculos de consumo, proyección, factura,
  series de las gráficas, recordatorio y lectura/escritura del CSV.
- **De extremo a extremo** (`e2e/requerimientos.e2e.mjs`, con Playwright): abren la app compilada en un
  navegador con tamaño de teléfono y la usan como una persona, una prueba o más por requerimiento.

```bash
npm install
npx ng build
npx playwright install chromium   # solo la primera vez
npm test
```

`npm test` deja en `reportes/` la **matriz de validación** (`matriz-validacion.html`, `.md` y `.json`)
con el estado de cada requerimiento y el porcentaje aprobado. Si alguna prueba falla, el comando termina
con error.

## Generar el APK

**Opción A: GitHub Actions (recomendada).** El flujo `.github/workflows/apk.yml` del repositorio compila
la app, ejecuta todas las pruebas y, solo si pasan, compila el APK y lo publica en *Releases* junto con la
matriz de validación. Enlace de descarga directa de la última versión:

https://github.com/dachaparro/VatioProject/releases/latest/download/vatio.apk

**Opción B: Android Studio.**

```bash
npm install
npx ng build
npx cap sync android
npx cap open android
```

En Android Studio: *Build > Build App Bundle(s) / APK(s) > Build APK(s)*.

## Estructura

```
src/app/
  core/
    models.ts          Modelos: Config, Lectura, Equipo
    calc.ts            Cálculos: consumo, proyección, factura, gráficas, recordatorio
    csv.ts             Exportar e importar lecturas en CSV
    data.service.ts    Persistencia local con Capacitor Preferences
    foto.service.ts    Cámara y galería (Capacitor Camera + Filesystem)
    avisos.service.ts  Notificaciones locales del límite y recordatorios
  shared/
    tambores.component.ts        Números con el estilo de los tambores del medidor
    grafica-barras.component.ts  Gráfica SVG con línea del límite
    logo.component.ts            Marca de Vatio
  pages/
    onboarding/   1. Configuración inicial (dos pasos)
    inicio/       2. Inicio: consumo frente al límite, proyección y factura
    lectura/      3. Registrar / editar lectura
    historial/    5. Historial con gráficas
    limite/       6. Límite mensual y avisos
    equipos/      7. Electrodomésticos
    equipo/          Agregar / editar electrodoméstico
    ajustes/      8. Ajustes, exportar e importar
e2e/              Pruebas de extremo a extremo y datos de prueba
scripts/          Matriz de validación e imágenes de marca (ícono y pantalla de carga)
assets/           Imágenes fuente del ícono y la pantalla de carga
android/          Proyecto nativo Android generado por Capacitor
```

La pantalla 4 del diseño (notificación del límite) es la notificación del sistema que genera
`avisos.service.ts`; dentro de la app se muestra además como mensaje emergente.

## Identidad visual

- Colores: cobalto `#2346D3` (marca y acciones), azul noche `#14245C`, ámbar `#F5A300` (aviso),
  rojo `#D7263D` (límite superado), verde `#1F9D6B` (vas bien), fondo `#F3F5FA`. Incluye modo oscuro.
- Tipografía: Archivo (variable, empaquetada en la app para funcionar sin internet).
- Ícono y pantalla de carga: `npm run marca` los regenera desde `scripts/generar-marca.mjs`.

## Plugins nativos

| Plugin | Uso |
| --- | --- |
| @capacitor/camera | Foto del medidor desde cámara o galería |
| @capacitor/filesystem | Guardar las fotos y el CSV exportado |
| @capacitor/preferences | Almacenamiento local de configuración, lecturas y equipos |
| @capacitor/local-notifications | Avisos del límite y recordatorio de lectura |
| @capacitor/share | Compartir el CSV exportado |
| @capacitor/splash-screen | Pantalla de carga con la marca |
| @capacitor/status-bar | Barra de estado con el color de la marca |
