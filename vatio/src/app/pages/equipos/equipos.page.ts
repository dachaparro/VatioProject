import { Component, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { DataService } from '../../core/data.service';
import { kwhEquipo } from '../../core/calc';
import { iconoEquipo } from '../../shared/iconos';

/** Pantalla 7 — Calculadora de consumo por electrodoméstico (RF11). */
@Component({
  selector: 'app-equipos',
  imports: [
    DecimalPipe,
    RouterLink,
    IonButton,
    IonContent,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonTitle,
    IonToolbar,
  ],
  templateUrl: './equipos.page.html',
  styles: `
    .total .valor { margin: 0 0 4px; font-size: 1.8rem; font-weight: 750; font-stretch: 112%; }
    .total p:last-child { margin: 0; }
    .icono { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center;
      background: rgba(var(--ion-color-primary-rgb), 0.1); color: var(--ion-color-primary); font-size: 1.3rem; margin-right: 12px; }
    .proporcion { height: 4px; border-radius: 2px; background: var(--vatio-linea); margin-top: 8px; overflow: hidden; }
    .proporcion span { display: block; height: 100%; background: var(--ion-color-primary); border-radius: 2px; }
    .cifras { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; font-size: 0.875rem; }
    .cifras span { color: var(--vatio-texto-suave); }
    .vacio { text-align: center; padding: 28px 22px; }
    .vacio ion-icon { font-size: 2.2rem; color: var(--ion-color-primary); }
    .vacio h2 { margin: 10px 0 6px; }
    .vacio p { color: var(--vatio-texto-suave); margin: 0; }
  `,
})
export class EquiposPage {
  private data = inject(DataService);
  readonly tarifa = computed(() => this.data.config()?.tarifa ?? 0);

  /** Equipos ordenados de mayor a menor consumo mensual. */
  readonly lista = computed(() => {
    const items = this.data.equipos().map((e) => ({ ...e, kwh: kwhEquipo(e), icono: iconoEquipo(e.nombre) }));
    const max = Math.max(1, ...items.map((e) => e.kwh));
    return items.sort((a, b) => b.kwh - a.kwh).map((e) => ({ ...e, proporcion: e.kwh / max }));
  });

  readonly total = computed(() => this.lista().reduce((s, e) => s + e.kwh, 0));
}
