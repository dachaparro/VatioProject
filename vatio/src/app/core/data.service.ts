import { Injectable, computed, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { Config, Equipo, EstadoAvisos, Lectura } from './models';
import { calcularResumen, tiempo } from './calc';
import { generarCsv, unirLecturas } from './csv';
import { FotoService } from './foto.service';

const K_CONFIG = 'vatio.config';
const K_LECTURAS = 'vatio.lecturas';
const K_EQUIPOS = 'vatio.equipos';
const K_AVISOS = 'vatio.avisos';

/**
 * Fuente única de datos de la app. Persiste todo en el dispositivo con
 * Capacitor Preferences (almacenamiento local nativo), sin servidores (RNF02, RNF03).
 */
@Injectable({ providedIn: 'root' })
export class DataService {
  readonly config = signal<Config | null>(null);
  readonly lecturas = signal<Lectura[]>([]);
  readonly equipos = signal<Equipo[]>([]);
  readonly estadoAvisos = signal<EstadoAvisos | null>(null);
  /** Momento de referencia para los cálculos; se refresca al entrar a cada pantalla. */
  readonly ahora = signal(new Date());

  readonly resumen = computed(() => {
    const c = this.config();
    return c ? calcularResumen(c, this.lecturas(), this.ahora()) : null;
  });

  private readonly listo: Promise<void>;

  constructor(private fotos: FotoService) {
    this.listo = this.cargar();
  }

  whenReady(): Promise<void> {
    return this.listo;
  }

  refrescarHora(): void {
    this.ahora.set(new Date());
  }

  private async leer<T>(key: string): Promise<T | null> {
    const { value } = await Preferences.get({ key });
    return value ? (JSON.parse(value) as T) : null;
  }

  private async escribir(key: string, valor: unknown): Promise<void> {
    await Preferences.set({ key, value: JSON.stringify(valor) });
  }

  private async cargar(): Promise<void> {
    this.config.set(await this.leer<Config>(K_CONFIG));
    this.lecturas.set(ordenar((await this.leer<Lectura[]>(K_LECTURAS)) ?? []));
    this.equipos.set((await this.leer<Equipo[]>(K_EQUIPOS)) ?? []);
    this.estadoAvisos.set(await this.leer<EstadoAvisos>(K_AVISOS));
  }

  // ---- Configuración ----

  async guardarConfig(c: Config): Promise<void> {
    this.config.set(c);
    await this.escribir(K_CONFIG, c);
  }

  async guardarEstadoAvisos(e: EstadoAvisos): Promise<void> {
    this.estadoAvisos.set(e);
    await this.escribir(K_AVISOS, e);
  }

  // ---- Lecturas ----

  lectura(id: string): Lectura | undefined {
    return this.lecturas().find((l) => l.id === id);
  }

  async guardarLectura(l: Lectura): Promise<void> {
    const otras = this.lecturas().filter((x) => x.id !== l.id);
    const lista = ordenar([...otras, l]);
    this.lecturas.set(lista);
    await this.escribir(K_LECTURAS, lista);
  }

  async eliminarLectura(id: string): Promise<void> {
    const l = this.lectura(id);
    if (l?.foto) await this.fotos.eliminar(l.foto);
    const lista = this.lecturas().filter((x) => x.id !== id);
    this.lecturas.set(lista);
    await this.escribir(K_LECTURAS, lista);
  }

  // ---- Electrodomésticos ----

  equipo(id: string): Equipo | undefined {
    return this.equipos().find((e) => e.id === id);
  }

  async guardarEquipo(e: Equipo): Promise<void> {
    const lista = [...this.equipos().filter((x) => x.id !== e.id), e];
    this.equipos.set(lista);
    await this.escribir(K_EQUIPOS, lista);
  }

  async eliminarEquipo(id: string): Promise<void> {
    const lista = this.equipos().filter((x) => x.id !== id);
    this.equipos.set(lista);
    await this.escribir(K_EQUIPOS, lista);
  }

  // ---- Exportar, importar y borrar ----

  /** CSV de respaldo con todas las lecturas (RF14). */
  csv(): string {
    return generarCsv(this.lecturas());
  }

  /**
   * Agrega lecturas importadas de un CSV sin duplicar fechas (RF15).
   * Si el medidor quedaría retrocediendo, no guarda nada y devuelve el error.
   */
  async importarLecturas(nuevas: Lectura[]): Promise<{ agregadas: number; error?: string }> {
    const r = unirLecturas(this.lecturas(), nuevas);
    if (r.error) return { agregadas: 0, error: r.error };
    this.lecturas.set(r.lista);
    await this.escribir(K_LECTURAS, r.lista);
    return { agregadas: r.agregadas };
  }

  async borrarTodo(): Promise<void> {
    await this.fotos.eliminarTodas();
    await Preferences.clear();
    this.config.set(null);
    this.lecturas.set([]);
    this.equipos.set([]);
    this.estadoAvisos.set(null);
  }
}

function ordenar(lista: Lectura[]): Lectura[] {
  return [...lista].sort((a, b) => tiempo(a) - tiempo(b));
}
