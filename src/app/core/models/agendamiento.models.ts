import { PeriodoAcademico } from './periodo-academico.models';

export type EstadoAgendamiento = 'PROGRAMADO' | 'CANCELADO';

export interface NodoSimple {
  idNodo: number;
  nombre: string;
  localidad: string | null;
}

export interface SimulacroResumen {
  idSimulacro: number;
  nombre: string;
  descripcion: string | null;
  tiempoLimiteMinutos: number;
  idPeriodo: number | null;
  nombrePeriodo: string | null;
}

export interface AgendamientoCatalogos {
  periodoActivo: PeriodoAcademico | null;
  simulacros: SimulacroResumen[];
  nodos: NodoSimple[];
  maxNodosConcurrentesDia: number;
  duracionSimulacroMinutos: number;
}

export interface CalendarioCatalogos extends AgendamientoCatalogos {
  periodos: PeriodoAcademico[];
}

export interface CalendarioFiltro extends AgendamientoFiltro {
  idPeriodo?: number | null;
}

export interface DisponibilidadFecha {
  fecha: string;
  maxNodosConcurrentesDia: number;
  totalNodosOcupados: number;
  cuposDisponibles: number;
  nodosOcupados: NodoSimple[];
}

export interface AgendamientoItem {
  idAgendamiento: number;
  idSimulacro: number;
  nombreSimulacro: string;
  tiempoLimiteMinutos: number;
  idPeriodo: number | null;
  nombrePeriodo: string | null;
  idNodo: number;
  nombreNodo: string;
  localidadNodo: string | null;
  fechaProgramada: string;
  horaInicio: string;
  horaFin: string;
  estado: EstadoAgendamiento;
  observacion: string | null;
  fechaCreacion: string | null;
  fechaActualizacion: string | null;
}

export interface AgendamientoCrearRequest {
  idSimulacro: number;
  fechaProgramada: string;
  horaInicio: string;
  horaFin?: string | null;
  idsNodos: number[];
  observacion?: string | null;
}

export interface AgendamientoActualizarRequest {
  idNodo: number;
  fechaProgramada: string;
  horaInicio: string;
  horaFin: string;
  observacion?: string | null;
}

export interface SimulacroCrearRapidoRequest {
  nombre: string;
  descripcion?: string | null;
  tiempoLimiteMinutos?: number | null;
}

export interface AgendamientoFiltro {
  fechaDesde?: string | null;
  fechaHasta?: string | null;
  idNodo?: number | null;
  idSimulacro?: number | null;
  estado?: EstadoAgendamiento | null;
}
