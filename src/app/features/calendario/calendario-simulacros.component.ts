import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  AgendamientoItem,
  CalendarioCatalogos,
  EstadoAgendamiento
} from '../../core/models/agendamiento.models';
import { PeriodoAcademico } from '../../core/models/periodo-academico.models';
import { AgendamientoService } from '../../core/services/agendamiento.service';
import { AuthService } from '../../core/services/auth.service';

export type VistaCalendario = 'DIA' | 'MES' | 'ANIO' | 'PERIODO';

export interface BloqueDiaCalendario {
  item: AgendamientoItem;
  topPx: number;
  heightPx: number;
  leftPct: number;
  widthPct: number;
  laneIndex: number;
  totalLanes: number;
  esMiNodo: boolean;
  colorHex: string;
}

export interface CeldaMesCalendario {
  fechaIso: string;
  diaNumero: number;
  esMesActual: boolean;
  esHoy: boolean;
  esFinDeSemana: boolean;
  eventos: AgendamientoItem[];
  maxSimultaneos: number;
}

export interface MiniDiaAnio {
  fechaIso: string;
  diaNumero: number;
  esMesActual: boolean;
  esHoy: boolean;
  totalEventos: number;
  incluyeMiNodo: boolean;
}

export interface MiniMesAnio {
  mesIndex: number;
  nombreMes: string;
  celdas: MiniDiaAnio[];
}

export interface GrupoFechaPeriodo {
  fechaIso: string;
  esFinDeSemana: boolean;
  eventos: AgendamientoItem[];
  maxSimultaneos: number;
}

const MESES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre'
];

const DIAS_SEMANA_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const DIAS_SEMANA_LARGOS = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado'
];

const COLORES_NODO = [
  '#2f5fd0',
  '#0f766e',
  '#7c3aed',
  '#b45309',
  '#be185d',
  '#0369a1',
  '#4d7c0f',
  '#9333ea',
  '#c2410c',
  '#1d4ed8',
  '#047857',
  '#6d28d9'
];

const PX_POR_MINUTO = 1;

@Component({
  selector: 'app-calendario-simulacros',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './calendario-simulacros.component.html',
  styleUrl: './calendario-simulacros.component.css'
})
export class CalendarioSimulacrosComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly agendamientoService = inject(AgendamientoService);
  private readonly subscriptions = new Subscription();

  readonly diasSemana = DIAS_SEMANA_CORTOS;
  readonly diasSemanaIniciales = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

  user = this.authService.currentUser;
  userInitials = computed(() => {
    const u = this.user();
    if (!u) return 'US';
    return `${u.nombres.charAt(0)}${u.apellidos.charAt(0)}`.toUpperCase();
  });

  miNodoId = computed(() => this.user()?.nodo?.idNodo ?? null);
  miNodoNombre = computed(() => this.user()?.nodo?.nombre ?? null);
  rolLabel = computed(() => {
    const rol = this.user()?.rol?.nombre?.toUpperCase();
    if (rol === 'DIRECTIVO') return 'Coordinador de Nodo';
    if (rol === 'PROFESOR') return 'Profesor';
    return 'Administrador';
  });

  embedded = input(false);
  hideFilterBar = input(false);
  hideNodeFilters = input(false);
  hideEstadoFilter = input(false);
  externalCatalogos = input<CalendarioCatalogos | null>(null);
  externalEventos = input<AgendamientoItem[] | null>(null);

  private readonly internalCatalogos = signal<CalendarioCatalogos | null>(null);
  private readonly internalAgendamientos = signal<AgendamientoItem[]>([]);

  catalogos = computed(() => this.externalCatalogos() ?? this.internalCatalogos());
  todosAgendamientos = computed(() => this.externalEventos() ?? this.internalAgendamientos());

  cargando = signal(true);
  mensajeError = signal('');

  vista = signal<VistaCalendario>('MES');
  fechaReferencia = signal<string>(this.formatearFechaLocal(new Date()));
  anioActual = computed(() => this.parsearFechaLocal(this.fechaReferencia()).getFullYear());

  soloMiNodo = signal(false);
  filtroNodoId = signal<number | null>(null);
  filtroSimulacroId = signal<number | null>(null);
  filtroPeriodoId = signal<number | null>(null);
  filtroEstado = signal<EstadoAgendamiento | 'TODOS'>('PROGRAMADO');

  eventoSeleccionado = signal<AgendamientoItem | null>(null);

  periodos = computed(() => this.catalogos()?.periodos ?? []);
  periodoActivo = computed(() => this.catalogos()?.periodoActivo ?? null);
  simulacros = computed(() => this.catalogos()?.simulacros ?? []);
  nodos = computed(() => this.catalogos()?.nodos ?? []);
  maxNodosDia = computed(() => this.catalogos()?.maxNodosConcurrentesDia ?? 2);
  duracionDefault = computed(() => this.catalogos()?.duracionSimulacroMinutos ?? 240);

  periodoVistaSeleccionado = computed<PeriodoAcademico | null>(() => {
    const lista = this.periodos();
    const selId = this.filtroPeriodoId();
    if (selId != null) {
      return lista.find((p) => p.idPeriodo === selId) ?? null;
    }
    return this.periodoActivo() ?? lista[0] ?? null;
  });

  eventosFiltrados = computed(() => {
    const items = this.todosAgendamientos();
    const soloMio = this.soloMiNodo();
    const miNodo = this.miNodoId();
    const idNodo = this.filtroNodoId();
    const idSimulacro = this.filtroSimulacroId();
    const idPeriodo = this.filtroPeriodoId();
    const vistaActual = this.vista();
    const estSel = this.filtroEstado();

    const periodoParaVista =
      vistaActual === 'PERIODO' ? this.periodoVistaSeleccionado()?.idPeriodo ?? null : idPeriodo;

    return items.filter((item) => {
      if (estSel !== 'TODOS' && this.externalEventos() !== null && item.estado !== estSel) return false;
      if (soloMio && miNodo != null && item.idNodo !== miNodo) return false;
      if (!soloMio && idNodo != null && item.idNodo !== idNodo) return false;
      if (idSimulacro != null && item.idSimulacro !== idSimulacro) return false;
      if (periodoParaVista != null && item.idPeriodo !== periodoParaVista) return false;
      return true;
    });
  });

  eventosPorFecha = computed(() => {
    const mapa = new Map<string, AgendamientoItem[]>();
    for (const item of this.eventosFiltrados()) {
      const lista = mapa.get(item.fechaProgramada) ?? [];
      lista.push(item);
      mapa.set(item.fechaProgramada, lista);
    }
    for (const lista of mapa.values()) {
      lista.sort((a, b) => {
        const cmpHora = a.horaInicio.localeCompare(b.horaInicio);
        return cmpHora !== 0 ? cmpHora : a.nombreNodo.localeCompare(b.nombreNodo);
      });
    }
    return mapa;
  });

  tituloRangoActual = computed(() => {
    const ref = this.parsearFechaLocal(this.fechaReferencia());
    const v = this.vista();
    if (v === 'DIA') {
      const diaNombre = DIAS_SEMANA_LARGOS[ref.getDay()];
      return `${diaNombre}, ${ref.getDate()} de ${MESES_ES[ref.getMonth()].toLowerCase()} de ${ref.getFullYear()}`;
    }
    if (v === 'MES') {
      return `${MESES_ES[ref.getMonth()]} ${ref.getFullYear()}`;
    }
    if (v === 'ANIO') {
      return `Año ${ref.getFullYear()}`;
    }
    const p = this.periodoVistaSeleccionado();
    return p ? `Periodo ${p.nombre} (${p.fechaInicio} a ${p.fechaFin})` : 'Vista por Periodo';
  });

  // Rango horario de la vista Dia (al menos 06:00 - 22:00, expandible si hay eventos fuera)
  rangoHorasDia = computed(() => {
    const eventos = this.eventosPorFecha().get(this.fechaReferencia()) ?? [];
    let minHora = 6;
    let maxHora = 22;
    for (const ev of eventos) {
      const iniH = Math.floor(this.aMinutos(ev.horaInicio) / 60);
      const finH = Math.ceil(this.aMinutos(ev.horaFin) / 60);
      if (iniH < minHora) minHora = Math.max(0, iniH);
      if (finH > maxHora) maxHora = Math.min(24, finH);
    }
    const horas: number[] = [];
    for (let h = minHora; h <= maxHora; h++) {
      horas.push(h);
    }
    return { minHora, maxHora, horas, alturaPx: (maxHora - minHora) * 60 * PX_POR_MINUTO };
  });

  bloquesDia = computed<BloqueDiaCalendario[]>(() => {
    const eventos = this.eventosPorFecha().get(this.fechaReferencia()) ?? [];
    const { minHora } = this.rangoHorasDia();
    return this.calcularBloquesConCarriles(eventos, minHora * 60);
  });

  maxSimultaneosDiaActual = computed(() => {
    const eventos = this.eventosPorFecha().get(this.fechaReferencia()) ?? [];
    return this.calcularMaxSimultaneos(eventos);
  });

  celdasMes = computed<CeldaMesCalendario[]>(() => {
    const ref = this.parsearFechaLocal(this.fechaReferencia());
    const year = ref.getFullYear();
    const month = ref.getMonth();
    const primeroMes = new Date(year, month, 1);
    const offsetLunes = (primeroMes.getDay() + 6) % 7;
    const inicioGrilla = new Date(year, month, 1 - offsetLunes);

    const ultimoMes = new Date(year, month + 1, 0);
    const totalDiasNecesarios = offsetLunes + ultimoMes.getDate();
    const totalCeldas = totalDiasNecesarios > 35 ? 42 : 35;

    const hoyIso = this.formatearFechaLocal(new Date());
    const mapa = this.eventosPorFecha();
    const celdas: CeldaMesCalendario[] = [];

    for (let i = 0; i < totalCeldas; i++) {
      const d = new Date(inicioGrilla.getFullYear(), inicioGrilla.getMonth(), inicioGrilla.getDate() + i);
      const fechaIso = this.formatearFechaLocal(d);
      const dayOfWeek = d.getDay();
      const eventos = mapa.get(fechaIso) ?? [];

      celdas.push({
        fechaIso,
        diaNumero: d.getDate(),
        esMesActual: d.getMonth() === month,
        esHoy: fechaIso === hoyIso,
        esFinDeSemana: dayOfWeek === 0 || dayOfWeek === 6,
        eventos,
        maxSimultaneos: this.calcularMaxSimultaneos(eventos)
      });
    }
    return celdas;
  });

  mesesAnio = computed<MiniMesAnio[]>(() => {
    const year = this.parsearFechaLocal(this.fechaReferencia()).getFullYear();
    const hoyIso = this.formatearFechaLocal(new Date());
    const mapa = this.eventosPorFecha();
    const miNodo = this.miNodoId();

    return MESES_ES.map((nombreMes, mesIndex) => {
      const primero = new Date(year, mesIndex, 1);
      const offsetLunes = (primero.getDay() + 6) % 7;
      const inicio = new Date(year, mesIndex, 1 - offsetLunes);
      const celdas: MiniDiaAnio[] = [];

      for (let i = 0; i < 42; i++) {
        const d = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i);
        const fechaIso = this.formatearFechaLocal(d);
        const evs = mapa.get(fechaIso) ?? [];
        celdas.push({
          fechaIso,
          diaNumero: d.getDate(),
          esMesActual: d.getMonth() === mesIndex,
          esHoy: fechaIso === hoyIso,
          totalEventos: evs.length,
          incluyeMiNodo: miNodo != null && evs.some((e) => e.idNodo === miNodo)
        });
      }

      return { mesIndex, nombreMes, celdas };
    });
  });

  gruposPeriodo = computed<GrupoFechaPeriodo[]>(() => {
    const mapa = this.eventosPorFecha();
    const fechasOrdenadas = Array.from(mapa.keys()).sort();
    return fechasOrdenadas.map((fechaIso) => {
      const eventos = mapa.get(fechaIso) ?? [];
      const day = this.parsearFechaLocal(fechaIso).getDay();
      return {
        fechaIso,
        esFinDeSemana: day === 0 || day === 6,
        eventos,
        maxSimultaneos: this.calcularMaxSimultaneos(eventos)
      };
    });
  });

  coincidentesSeleccionado = computed(() => {
    const sel = this.eventoSeleccionado();
    if (!sel) return [];
    const iniSel = this.aMinutos(sel.horaInicio);
    const finSel = this.aMinutos(sel.horaFin);
    return (this.eventosPorFecha().get(sel.fechaProgramada) ?? []).filter((otro) => {
      if (otro.idAgendamiento === sel.idAgendamiento) return false;
      const iniOtro = this.aMinutos(otro.horaInicio);
      const finOtro = this.aMinutos(otro.horaFin);
      return iniOtro < finSel && finOtro > iniSel;
    });
  });

  ngOnInit(): void {
    if (this.externalCatalogos() !== null || this.externalEventos() !== null) {
      this.cargando.set(false);
      return;
    }
    this.cargarDatos();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  cargarDatos(): void {
    if (this.externalCatalogos() !== null || this.externalEventos() !== null) {
      this.cargando.set(false);
      return;
    }
    this.cargando.set(true);
    this.mensajeError.set('');

    const subCat = this.agendamientoService.obtenerCatalogosCalendario().subscribe({
      next: (cats) => {
        this.internalCatalogos.set(cats);
        this.cargarEventos();
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.mensajeError.set(
          this.extraerMensajeError(err, 'No fue posible cargar los catálogos del calendario.')
        );
      }
    });
    this.subscriptions.add(subCat);
  }

  cargarEventos(): void {
    if (this.externalEventos() !== null) {
      this.cargando.set(false);
      return;
    }
    this.cargando.set(true);
    const estSel = this.filtroEstado();
    const estado: EstadoAgendamiento | null = estSel === 'TODOS' ? null : estSel;

    const sub = this.agendamientoService.listarCalendario({ estado }).subscribe({
      next: (items) => {
        this.internalAgendamientos.set(items);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.mensajeError.set(
          this.extraerMensajeError(err, 'No fue posible consultar el calendario de simulacros.')
        );
      }
    });
    this.subscriptions.add(sub);
  }

  cambiarVista(nuevaVista: VistaCalendario): void {
    this.vista.set(nuevaVista);
    if (nuevaVista === 'PERIODO' && this.filtroPeriodoId() == null) {
      const activo = this.periodoActivo();
      if (activo) {
        this.filtroPeriodoId.set(activo.idPeriodo);
      }
    }
  }

  irAHoy(): void {
    this.fechaReferencia.set(this.formatearFechaLocal(new Date()));
    if (this.vista() === 'PERIODO' && this.periodoActivo()) {
      this.filtroPeriodoId.set(this.periodoActivo()!.idPeriodo);
    }
  }

  navegar(direccion: -1 | 1): void {
    const v = this.vista();
    if (v === 'PERIODO') {
      const lista = this.periodos();
      if (lista.length === 0) return;
      const actual = this.periodoVistaSeleccionado();
      const idx = actual ? lista.findIndex((p) => p.idPeriodo === actual.idPeriodo) : 0;
      const siguienteIdx = (idx + direccion + lista.length) % lista.length;
      this.filtroPeriodoId.set(lista[siguienteIdx].idPeriodo);
      return;
    }

    const ref = this.parsearFechaLocal(this.fechaReferencia());
    if (v === 'DIA') {
      ref.setDate(ref.getDate() + direccion);
    } else if (v === 'MES') {
      ref.setMonth(ref.getMonth() + direccion, 1);
    } else if (v === 'ANIO') {
      ref.setFullYear(ref.getFullYear() + direccion);
    }
    this.fechaReferencia.set(this.formatearFechaLocal(ref));
  }

  abrirDia(fechaIso: string): void {
    this.fechaReferencia.set(fechaIso);
    this.vista.set('DIA');
  }

  abrirMes(year: number, monthIndex: number): void {
    const fecha = new Date(year, monthIndex, 1);
    this.fechaReferencia.set(this.formatearFechaLocal(fecha));
    this.vista.set('MES');
  }

  abrirDetalleEvento(item: AgendamientoItem, event?: Event): void {
    event?.stopPropagation();
    this.eventoSeleccionado.set(item);
  }

  cerrarDetalle(): void {
    this.eventoSeleccionado.set(null);
  }

  verDiaDeEventoSeleccionado(): void {
    const sel = this.eventoSeleccionado();
    if (!sel) return;
    this.eventoSeleccionado.set(null);
    this.abrirDia(sel.fechaProgramada);
  }

  toggleSoloMiNodo(soloMio: boolean): void {
    this.soloMiNodo.set(soloMio);
    if (soloMio) {
      this.filtroNodoId.set(null);
    }
  }

  onFiltroNodoChange(event: Event): void {
    const val = (event.target as HTMLSelectElement | null)?.value ?? '';
    this.soloMiNodo.set(false);
    this.filtroNodoId.set(val ? Number(val) : null);
  }

  onFiltroSimulacroChange(event: Event): void {
    const val = (event.target as HTMLSelectElement | null)?.value ?? '';
    this.filtroSimulacroId.set(val ? Number(val) : null);
  }

  onFiltroPeriodoChange(event: Event): void {
    const val = (event.target as HTMLSelectElement | null)?.value ?? '';
    const idPeriodo = val ? Number(val) : null;
    this.filtroPeriodoId.set(idPeriodo);
    if (idPeriodo != null) {
      const p = this.periodos().find((item) => item.idPeriodo === idPeriodo);
      if (p && this.vista() !== 'PERIODO') {
        this.fechaReferencia.set(p.fechaInicio);
      }
    }
  }

  onFiltroEstadoChange(event: Event): void {
    const val = ((event.target as HTMLSelectElement | null)?.value ?? 'PROGRAMADO') as
      | EstadoAgendamiento
      | 'TODOS';
    this.filtroEstado.set(val);
    this.cargarEventos();
  }

  esMiNodo(item: AgendamientoItem): boolean {
    const miId = this.miNodoId();
    return miId != null && item.idNodo === miId;
  }

  colorParaNodo(idNodo: number): string {
    return COLORES_NODO[Math.abs(idNodo) % COLORES_NODO.length];
  }

  formatearHora(hora: string): string {
    return hora.slice(0, 5);
  }

  formatearHoraNumero(hora: number): string {
    return `${String(hora).padStart(2, '0')}:00`;
  }

  volverAlPanel(): void {
    const rol = this.user()?.rol?.nombre?.toUpperCase();
    if (rol === 'DIRECTIVO') {
      this.router.navigate(['/coordinador']);
      return;
    }
    if (rol === 'PROFESOR') {
      this.router.navigate(['/profesor']);
      return;
    }
    this.router.navigate(['/admin']);
  }

  cerrarSesion(): void {
    this.authService.logout();
    this.router.navigate(['/auth/login']);
  }

  private calcularBloquesConCarriles(
    eventos: AgendamientoItem[],
    gridInicioMin: number
  ): BloqueDiaCalendario[] {
    if (eventos.length === 0) return [];

    const ordenados = [...eventos]
      .map((item) => ({
        item,
        inicioMin: this.aMinutos(item.horaInicio),
        finMin: Math.max(this.aMinutos(item.horaInicio) + 30, this.aMinutos(item.horaFin))
      }))
      .sort((a, b) => a.inicioMin - b.inicioMin || a.finMin - b.finMin || a.item.nombreNodo.localeCompare(b.item.nombreNodo));

    const clusters: typeof ordenados[] = [];
    let clusterActual: typeof ordenados = [];
    let clusterMaxFin = -1;

    for (const ev of ordenados) {
      if (clusterActual.length === 0 || ev.inicioMin < clusterMaxFin) {
        clusterActual.push(ev);
        clusterMaxFin = Math.max(clusterMaxFin, ev.finMin);
      } else {
        clusters.push(clusterActual);
        clusterActual = [ev];
        clusterMaxFin = ev.finMin;
      }
    }
    if (clusterActual.length > 0) {
      clusters.push(clusterActual);
    }

    const resultado: BloqueDiaCalendario[] = [];
    for (const cluster of clusters) {
      const laneEnds: number[] = [];
      const asignaciones: Array<{ ev: (typeof ordenados)[number]; lane: number }> = [];

      for (const ev of cluster) {
        let lane = laneEnds.findIndex((endMin) => endMin <= ev.inicioMin);
        if (lane === -1) {
          lane = laneEnds.length;
          laneEnds.push(ev.finMin);
        } else {
          laneEnds[lane] = ev.finMin;
        }
        asignaciones.push({ ev, lane });
      }

      const totalLanes = Math.max(1, laneEnds.length);
      const widthPct = 100 / totalLanes;

      for (const { ev, lane } of asignaciones) {
        const duracionMin = ev.finMin - ev.inicioMin;
        resultado.push({
          item: ev.item,
          topPx: Math.max(0, (ev.inicioMin - gridInicioMin) * PX_POR_MINUTO),
          heightPx: Math.max(42, duracionMin * PX_POR_MINUTO),
          leftPct: lane * widthPct,
          widthPct,
          laneIndex: lane,
          totalLanes,
          esMiNodo: this.esMiNodo(ev.item),
          colorHex: this.colorParaNodo(ev.item.idNodo)
        });
      }
    }
    return resultado;
  }

  private calcularMaxSimultaneos(eventos: AgendamientoItem[]): number {
    if (eventos.length <= 1) return eventos.length;
    const puntos: Array<{ min: number; delta: number }> = [];
    for (const ev of eventos) {
      puntos.push({ min: this.aMinutos(ev.horaInicio), delta: 1 });
      puntos.push({ min: this.aMinutos(ev.horaFin), delta: -1 });
    }
    // Procesar cierres (-1) antes que aperturas (+1) en el mismo minuto exacto
    puntos.sort((a, b) => a.min - b.min || a.delta - b.delta);

    let activos = 0;
    let maxActivos = 0;
    for (const p of puntos) {
      activos += p.delta;
      if (activos > maxActivos) maxActivos = activos;
    }
    return maxActivos;
  }

  private aMinutos(hora: string): number {
    const [hStr, mStr] = hora.split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
  }

  private parsearFechaLocal(fechaIso: string): Date {
    const [y, m, d] = fechaIso.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }

  private formatearFechaLocal(fecha: Date): string {
    const y = fecha.getFullYear();
    const m = String(fecha.getMonth() + 1).padStart(2, '0');
    const d = String(fecha.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private extraerMensajeError(err: HttpErrorResponse, fallback: string): string {
    const apiMessage = err.error?.message;
    if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
      return apiMessage;
    }
    return fallback;
  }
}
