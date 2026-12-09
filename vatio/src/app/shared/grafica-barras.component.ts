import { Component, computed, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Barra } from '../core/calc';

/** Gráfica de barras en SVG con línea de referencia del límite (RF09). */
@Component({
  selector: 'app-grafica-barras',
  imports: [DecimalPipe],
  template: `
    <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" role="img" [attr.aria-label]="titulo()">
      <line [attr.x1]="izq" [attr.x2]="W - 8" [attr.y1]="base" [attr.y2]="base" class="eje" />
      @for (b of geo(); track $index) {
        @if (b.alto !== null) {
          <rect [attr.x]="b.x" [attr.y]="base - b.alto" [attr.width]="b.ancho" [attr.height]="b.alto" rx="4" [attr.class]="b.clase" [attr.data-valor]="b.valor" [attr.data-etiqueta]="b.etiqueta" />
          @if (mostrarValores()) {
            <text [attr.x]="b.x + b.ancho / 2" [attr.y]="b.alto > 24 ? base - b.alto + 15 : base - b.alto - 5" text-anchor="middle" [attr.class]="'valor ' + (b.alto > 24 ? 'dentro-' + b.clase : '')">{{ b.valor | number: '1.0-0' }}</text>
          }
        }
        @if (b.verEtiqueta) {
          <text [attr.x]="b.x + b.ancho / 2" [attr.y]="base + 16" text-anchor="middle" [class.actual]="b.actual" class="etiqueta">{{ b.etiqueta }}</text>
        }
      }
      @if (yRef() !== null) {
        <line [attr.x1]="izq" [attr.x2]="W - 8" [attr.y1]="yRef()" [attr.y2]="yRef()" class="referencia" />
        <!-- Leyenda arriba, fuera de las barras, para que no tape los valores -->
        <line [attr.x1]="izq" [attr.x2]="izq + 22" y1="10" y2="10" class="referencia" />
        <text [attr.x]="izq + 28" y="14" class="ref-texto">{{ etiquetaReferencia() }}</text>
      }
    </svg>
  `,
  styles: `
    svg { width: 100%; height: auto; display: block; font-family: inherit; }
    .eje { stroke: var(--vatio-linea); stroke-width: 1.5; }
    .normal { fill: #b9c2dc; }
    .actual-barra { fill: var(--ion-color-primary); }
    .excede { fill: var(--vatio-rojo); }
    .referencia { stroke: var(--vatio-texto); stroke-width: 1.5; stroke-dasharray: 5 4; opacity: 0.75; }
    .ref-texto { fill: var(--vatio-texto); font-size: 11px; font-weight: 600; }
    .etiqueta { fill: var(--vatio-texto-suave); font-size: 11px; }
    .etiqueta.actual { fill: var(--vatio-texto); font-weight: 700; }
    .valor { fill: var(--vatio-texto-suave); font-size: 10.5px; font-weight: 650; }
    .dentro-normal { fill: var(--vatio-texto); }
    .dentro-actual-barra, .dentro-excede { fill: #fff; }
    @media (prefers-color-scheme: dark) { .normal { fill: #3b4675; } }
  `
})
export class GraficaBarrasComponent {
  readonly barras = input.required<Barra[]>();
  readonly referencia = input<number | null>(null);
  readonly etiquetaReferencia = input('');
  readonly titulo = input('Consumo en kWh');
  readonly mostrarValores = input(true);

  readonly W = 340;
  readonly H = 220;
  readonly izq = 8;
  readonly base = 190;
  private readonly arriba = 40;

  private readonly max = computed(() => {
    const vals = this.barras().map((b) => b.valor ?? 0);
    return Math.max(1, ...vals, this.referencia() ?? 0) * 1.08;
  });

  readonly yRef = computed(() => {
    const r = this.referencia();
    if (r === null) return null;
    return this.base - (r / this.max()) * (this.base - this.arriba);
  });

  readonly geo = computed(() => {
    const barras = this.barras();
    const n = barras.length;
    const paso = (this.W - this.izq - 8) / n;
    const ancho = Math.min(32, paso * 0.62);
    const cada = n > 10 ? 2 : 1;
    const ref = this.referencia();
    return barras.map((b, i) => ({
      ...b,
      x: this.izq + paso * i + (paso - ancho) / 2,
      ancho,
      alto: b.valor === null ? null : Math.max(1, (b.valor / this.max()) * (this.base - this.arriba)),
      clase: b.actual ? 'actual-barra' : ref !== null && (b.valor ?? 0) > ref ? 'excede' : 'normal',
      verEtiqueta: (n - 1 - i) % cada === 0,
    }));
  });
}
