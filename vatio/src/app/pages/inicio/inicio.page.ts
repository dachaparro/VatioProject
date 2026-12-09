import { Component, computed, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonButton, IonContent, IonFab, IonFabButton, IonHeader, IonIcon, IonToolbar } from '@ionic/angular/standalone';
import { DataService } from '../../core/data.service';
import { TamboresComponent } from '../../shared/tambores.component';
import { LogoComponent } from '../../shared/logo.component';
import { DIA } from '../../core/calc';

/** Pantalla 2 — Inicio: consumo vs. límite, proyección y factura (RF04, RF06, RF07, RF08). */
@Component({
  selector: 'app-inicio',
  imports: [
    DatePipe,
    DecimalPipe,
    RouterLink,
    TamboresComponent,
    LogoComponent,
    IonButton,
    IonContent,
    IonFab,
    IonFabButton,
    IonHeader,
    IonIcon,
    IonToolbar,
  ],
  templateUrl: './inicio.page.html',
  styleUrl: './inicio.page.scss',
})
export class InicioPage {
  readonly data = inject(DataService);
  readonly r = this.data.resumen;
  readonly config = this.data.config;

  /** Último día del periodo (el fin es exclusivo). */
  readonly ultimoDia = computed(() => {
    const r = this.r();
    return r ? new Date(r.fin.getTime() - DIA) : null;
  });

  /**
   * Estado frente al límite, del más urgente al menos urgente.
   * Define el color de la barra y el mensaje (RF06, RF07).
   */
  readonly estado = computed<'sin-datos' | 'superado' | 'proyeccion' | 'alerta-80' | 'sin-proyeccion' | 'bien'>(() => {
    const r = this.r();
    if (!r || r.sinDatos) return 'sin-datos';
    if (r.exceso > 0) return 'superado';
    if (r.superara) return 'proyeccion';
    if (r.pct >= 80) return 'alerta-80';
    if (!r.proyeccionConfiable) return 'sin-proyeccion';
    return 'bien';
  });

  /** Posiciones de la barra del límite, en porcentaje del ancho. */
  readonly barra = computed(() => {
    const r = this.r();
    if (!r) return null;
    const escala = Math.max(r.limite, r.consumo, r.proyeccionConfiable ? r.proyeccion : 0) * 1.08 || 1;
    const p = (v: number) => Math.min(100, (v / escala) * 100);
    return {
      consumo: p(r.consumo),
      proyeccion: r.proyeccionConfiable ? p(r.proyeccion) : p(r.consumo),
      aviso: p(r.limite * 0.8),
      limite: p(r.limite),
    };
  });

  ionViewWillEnter(): void {
    this.data.refrescarHora();
  }
}
