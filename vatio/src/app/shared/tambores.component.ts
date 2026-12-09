import { Component, computed, input } from '@angular/core';

/**
 * Muestra un número como los tambores de un contador de energía:
 * dígitos enteros sobre fondo oscuro y el decimal en el tambor rojo.
 */
@Component({
  selector: 'app-tambores',
  template: `
    <span class="tambores" [class.grande]="tamano() === 'grande'" [class.claro]="claro()" role="img" [attr.aria-label]="etiqueta()">
      @for (d of enteros(); track $index) {
        <span class="tambor" [class.apagado]="d.apagado">{{ d.digito }}</span>
      }
      @if (decimales() > 0) {
        <span class="tambor rojo">{{ decimal() }}</span>
      }
      @if (unidad()) {
        <span class="unidad">{{ unidad() }}</span>
      }
    </span>
  `,
  styles: `
    :host { display: inline-block; }
    .tambores { display: inline-flex; align-items: center; gap: 3px; }
    .tambor {
      display: inline-grid;
      place-items: center;
      width: 1.35em;
      height: 1.75em;
      border-radius: 5px;
      background: linear-gradient(var(--vatio-tambor) 0 46%, #252c52 50%, var(--vatio-tambor) 54% 100%);
      color: var(--vatio-tambor-texto);
      font-weight: 650;
      font-stretch: 100%;
      font-size: 1.15rem;
      line-height: 1;
      box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.06), inset 0 -2px 0 rgba(0, 0, 0, 0.35);
    }
    .tambor.apagado { color: rgba(244, 246, 255, 0.38); }
    .tambor.rojo { background: var(--vatio-rojo); color: #fff; margin-left: 3px; }
    .grande .tambor { font-size: 2.1rem; border-radius: 8px; }
    .claro .tambor:not(.rojo) { background: rgba(255, 255, 255, 0.14); box-shadow: none; }
    .claro .tambor.apagado { color: rgba(255, 255, 255, 0.4); }
    .unidad { margin-left: 8px; font-weight: 650; font-size: 1rem; opacity: 0.85; }
  `,
})
export class TamboresComponent {
  readonly valor = input.required<number | null>();
  /** Cantidad mínima de tambores enteros; los ceros a la izquierda se ven apagados. */
  readonly digitos = input(4);
  readonly decimales = input(1);
  readonly unidad = input('');
  readonly tamano = input<'normal' | 'grande'>('normal');
  /** Para usar sobre fondo de color (tarjeta principal del Inicio). */
  readonly claro = input(false);

  private readonly redondeado = computed(() => {
    const v = Math.max(0, this.valor() ?? 0);
    const f = 10 ** this.decimales();
    return Math.round(v * f) / f;
  });

  readonly enteros = computed(() => {
    const txt = String(Math.floor(this.redondeado()));
    const relleno = txt.padStart(this.digitos(), '0');
    const ceros = relleno.length - txt.length;
    return [...relleno].map((digito, i) => ({ digito, apagado: i < ceros }));
  });

  readonly decimal = computed(() => {
    const f = 10 ** this.decimales();
    return String(Math.round((this.redondeado() % 1) * f)).padStart(this.decimales(), '0');
  });

  readonly etiqueta = computed(() => `${this.redondeado().toLocaleString('es-CO')} ${this.unidad()}`.trim());
}
