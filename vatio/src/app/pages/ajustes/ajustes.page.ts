import { Component, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  AlertController,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToggle,
  IonToolbar,
  NavController,
  ToastController,
} from '@ionic/angular/standalone';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { DataService } from '../../core/data.service';
import { AvisosService } from '../../core/avisos.service';
import { Config } from '../../core/models';
import { parsearCsv } from '../../core/csv';
import { proximoRecordatorio } from '../../core/calc';
import { LogoComponent } from '../../shared/logo.component';

/** Pantalla 8 — Ajustes: tarifa, periodo, recordatorio, exportar, importar y borrar (RF12, RF13, RF14, RF15). */
@Component({
  selector: 'app-ajustes',
  imports: [
    DatePipe,
    FormsModule,
    LogoComponent,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonSelect,
    IonSelectOption,
    IonTitle,
    IonToggle,
    IonToolbar,
  ],
  templateUrl: './ajustes.page.html',
  styles: `
    .acerca { display: flex; flex-direction: column; align-items: center; gap: 6px; margin: 28px 20px 40px; text-align: center; }
    .acerca strong { font-stretch: 118%; font-size: 1.05rem; }
    .acerca span { color: var(--vatio-texto-suave); font-size: 0.85rem; max-width: 22em; }
    .ion-text-end { text-align: right; }
  `,
})
export class AjustesPage {
  private data = inject(DataService);
  private avisos = inject(AvisosService);
  private alert = inject(AlertController);
  private toast = inject(ToastController);
  private nav = inject(NavController);

  @ViewChild('archivo') archivo?: ElementRef<HTMLInputElement>;

  readonly version = '1.0.0';
  readonly dias = Array.from({ length: 28 }, (_, i) => i + 1);
  c: Config | null = null;
  private readonly recordatorio = signal<Config['recordatorio'] | null>(null);

  readonly proximo = computed(() => {
    const r = this.recordatorio();
    return r ? proximoRecordatorio(r, this.data.ahora()) : null;
  });

  readonly totalLecturas = computed(() => this.data.lecturas().length);

  ionViewWillEnter(): void {
    this.data.refrescarHora();
    const c = this.data.config();
    this.c = c ? structuredClone(c) : null;
    this.recordatorio.set(c ? { ...c.recordatorio } : null);
  }

  async guardar(): Promise<void> {
    if (!this.c) return;
    const tarifa = Number(this.c.tarifa);
    if (!(tarifa > 0)) return;
    const anterior = this.data.config();
    await this.data.guardarConfig({ ...this.c, tarifa, diaInicio: Number(this.c.diaInicio) });
    this.recordatorio.set({ ...this.c.recordatorio });
    if (
      anterior?.recordatorio.activo !== this.c.recordatorio.activo ||
      anterior?.recordatorio.frecuencia !== this.c.recordatorio.frecuencia
    ) {
      await this.avisos.programarRecordatorio();
    }
  }

  async exportar(): Promise<void> {
    const csv = this.data.csv();
    const nombre = `vatio-lecturas-${new Date().toISOString().slice(0, 10)}.csv`;
    if (Capacitor.isNativePlatform()) {
      const r = await Filesystem.writeFile({ path: nombre, data: csv, directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title: 'Lecturas de Vatio', url: r.uri, dialogTitle: 'Guardar o enviar el CSV' });
    } else {
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = nombre;
      a.click();
      URL.revokeObjectURL(url);
    }
  }

  elegirArchivo(): void {
    this.archivo?.nativeElement.click();
  }

  /** Importa lecturas desde un CSV de respaldo (RF15). */
  async importar(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const { lecturas, errores } = parsearCsv(await file.text());
    if (errores.length || !lecturas.length) {
      const detalle = errores.length ? errores.slice(0, 3).join('<br>') : 'El archivo no tiene lecturas.';
      const a = await this.alert.create({ header: 'No se pudo importar', message: detalle, buttons: ['Entendido'] });
      await a.present();
      return;
    }
    const r = await this.data.importarLecturas(lecturas);
    if (r.error) {
      const a = await this.alert.create({ header: 'No se pudo importar', message: r.error, buttons: ['Entendido'] });
      await a.present();
      return;
    }
    await this.avisos.verificar();
    const t = await this.toast.create({
      message: r.agregadas === 1 ? 'Se importó 1 lectura' : `Se importaron ${r.agregadas} lecturas`,
      duration: 2000,
      color: 'success',
    });
    await t.present();
  }

  async borrar(): Promise<void> {
    const a = await this.alert.create({
      header: 'Borrar todos los datos',
      message: 'Se eliminarán lecturas, fotos, electrodomésticos y configuración. Esta acción no se puede deshacer.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Borrar',
          role: 'destructive',
          handler: async () => {
            await this.data.borrarTodo();
            await this.avisos.programarRecordatorio();
            this.nav.navigateRoot('/bienvenida');
          },
        },
      ],
    });
    await a.present();
  }
}
