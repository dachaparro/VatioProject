import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonFooter,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonToolbar,
} from '@ionic/angular/standalone';
import { DataService } from '../../core/data.service';
import { AvisosService } from '../../core/avisos.service';
import { nuevoId, subsistencia, toLocalIso } from '../../core/calc';
import { LogoComponent } from '../../shared/logo.component';
import { TamboresComponent } from '../../shared/tambores.component';

/** Pantalla 1 — Configuración inicial en dos pasos (RF01, RF05). Solo aparece en el primer uso. */
@Component({
  selector: 'app-onboarding',
  imports: [
    FormsModule,
    LogoComponent,
    TamboresComponent,
    IonButton,
    IonContent,
    IonFooter,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonSelect,
    IonSelectOption,
    IonToolbar,
  ],
  templateUrl: './onboarding.page.html',
  styleUrl: './onboarding.page.scss',
})
export class OnboardingPage {
  private data = inject(DataService);
  private avisos = inject(AvisosService);
  private router = inject(Router);

  readonly dias = Array.from({ length: 28 }, (_, i) => i + 1);
  readonly paso = signal<0 | 1 | 2>(0);

  tarifa: number | null = null;
  diaInicio = 1;
  altitud: 'baja' | 'alta' = 'alta';
  lectura: number | null = null;
  limite: number | null = 130;
  private limiteTocado = false;

  readonly error = signal('');
  readonly guardando = signal(false);

  get sugerido(): number {
    return subsistencia(this.altitud === 'alta');
  }

  get lecturaNum(): number | null {
    return this.lectura === null || (this.lectura as unknown) === '' ? null : Number(this.lectura);
  }

  cambiarAltitud(): void {
    if (!this.limiteTocado) this.limite = this.sugerido;
  }

  tocarLimite(): void {
    this.limiteTocado = true;
  }

  empezar(): void {
    this.paso.set(1);
  }

  siguiente(): void {
    if (!this.tarifa || this.tarifa <= 0) return this.error.set('Escribe la tarifa del kWh que aparece en tu último recibo.');
    this.error.set('');
    this.paso.set(2);
  }

  atras(): void {
    this.error.set('');
    this.paso.set(this.paso() === 2 ? 1 : 0);
  }

  async terminar(): Promise<void> {
    const lectura = this.lecturaNum;
    if (lectura === null || lectura < 0) return this.error.set('Escribe la lectura que marca hoy tu medidor.');
    if (!this.limite || this.limite <= 0) return this.error.set('El límite mensual debe ser mayor que cero.');
    this.error.set('');
    this.guardando.set(true);
    await this.data.guardarConfig({
      tarifa: Number(this.tarifa),
      diaInicio: this.diaInicio,
      altitudAlta: this.altitud === 'alta',
      limiteKwh: Number(this.limite),
      avisos: { a80: true, a100: true, proyeccion: true },
      recordatorio: { activo: false, frecuencia: 'semanal' },
    });
    await this.data.guardarLectura({ id: nuevoId(), fecha: toLocalIso(new Date()), valor: lectura });
    await this.avisos.pedirPermiso();
    this.guardando.set(false);
    this.router.navigateByUrl('/tabs/inicio', { replaceUrl: true });
  }
}
