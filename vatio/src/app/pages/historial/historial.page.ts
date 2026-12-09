import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, formatDate } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { DataService } from '../../core/data.service';
import { Lectura } from '../../core/models';
import { serieDiaria, serieMensual, serieSemanal } from '../../core/calc';
import { GraficaBarrasComponent } from '../../shared/grafica-barras.component';

type Vista = 'dia' | 'semana' | 'mes';
type FilaLectura = Lectura & { consumo: number | null };

/** Pantalla 5 — Historial con gráficas y lista de lecturas (RF09, RF10). */
@Component({
  selector: 'app-historial',
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    RouterLink,
    GraficaBarrasComponent,
    IonContent,
    IonHeader,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonTitle,
    IonToolbar,
  ],
  templateUrl: './historial.page.html',
  styles: `
    .vistas { margin: 4px 16px 0; width: calc(100% - 32px); }
    .vacio { color: var(--vatio-texto-suave); margin: 8px 20px; }
    .pie { text-align: center; margin: 16px 20px 32px; }
  `,
})
export class HistorialPage {
  private data = inject(DataService);
  readonly vista = signal<Vista>('mes');
  vistaModelo: Vista = 'mes';

  readonly barras = computed(() => {
    const l = this.data.lecturas();
    const ahora = this.data.ahora();
    const c = this.data.config();
    switch (this.vista()) {
      case 'dia':
        return serieDiaria(l, ahora);
      case 'semana':
        return serieSemanal(l, ahora);
      default:
        return serieMensual(l, ahora, c?.diaInicio ?? 1);
    }
  });

  /** Línea de referencia: el límite mensual, o su equivalente por día o semana. */
  readonly referencia = computed(() => {
    const lim = this.data.config()?.limiteKwh ?? 0;
    const v = this.vista();
    return v === 'mes' ? lim : v === 'semana' ? (lim / 30) * 7 : lim / 30;
  });

  readonly etiquetaRef = computed(() => {
    const v = this.vista();
    const n = Math.round(this.referencia() * 10) / 10;
    return v === 'mes' ? `Límite ${n} kWh` : v === 'semana' ? `Meta semanal ${n} kWh` : `Meta diaria ${n} kWh`;
  });

  readonly unidad = computed(() => ({ dia: 'kWh por día', semana: 'kWh por semana', mes: 'kWh por periodo' })[this.vista()]);

  /** Lecturas de la más reciente a la más antigua, con el consumo respecto a la anterior. */
  readonly lista = computed(() => {
    const l = this.data.lecturas();
    return l
      .map((x, i) => ({ ...x, consumo: i > 0 ? x.valor - l[i - 1].valor : null }))
      .reverse();
  });

  /** Lecturas agrupadas por mes, de la más reciente a la más antigua. */
  readonly grupos = computed(() => {
    const grupos: { clave: string; titulo: string; lecturas: FilaLectura[] }[] = [];
    for (const l of this.lista()) {
      const clave = l.fecha.slice(0, 7);
      let g = grupos.at(-1);
      if (!g || g.clave !== clave) {
        const mes = formatDate(l.fecha, "MMMM 'de' y", 'es-CO');
        g = { clave, titulo: mes.charAt(0).toUpperCase() + mes.slice(1), lecturas: [] };
        grupos.push(g);
      }
      g.lecturas.push(l);
    }
    return grupos;
  });

  cambiarVista(): void {
    this.vista.set(this.vistaModelo);
  }

  ionViewWillEnter(): void {
    this.data.refrescarHora();
  }
}
