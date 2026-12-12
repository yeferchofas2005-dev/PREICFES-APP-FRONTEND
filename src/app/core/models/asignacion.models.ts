import { PaginaResponse } from './user-management.models';
import { SalonItem } from './infraestructura.models';

export type TipoAsignacionSalon = 'FIJA' | 'TEMPORAL';
export type DiaClaseFinSemana = 'SABADO' | 'DOMINGO';

export interface ProfesorResumenItem {
  idUsuario: number;
  nombres: string;
  apellidos: string;
  documento: string;
  correo: string;
}

export interface AsignacionCatalogos {
  idNodo: number;
  nombreNodo: string;
  idPeriodoActivo: number;
  nombrePeriodoActivo: string;
  fechaInicioPeriodo: string;
  fechaFinPeriodo: string;
  permitirCodocenciaSalon: boolean;
  salones: SalonItem[];
  profesores: ProfesorResumenItem[];
}

export interface GrupoAsignacionItem {
  idGrupo: number;
  idNodo: number;
  idPeriodo: number;
  nombrePeriodo: string;
  idProfesorBase: number;
  nombreProfesorBase: string;
  nombre: string;
  activo: boolean;
  totalEstudiantes: number;
}

export interface GrupoRequest {
  nombre: string;
  idProfesorBase: number;
  activo?: boolean;
}

export interface EstudianteGrupoItem {
  idUsuario: number;
  nombres: string;
  apellidos: string;
  documento: string;
  correo: string;
  activo: boolean;
  idGrupo: number | null;
  nombreGrupo: string | null;
}

export type PaginaEstudiantesGrupo = PaginaResponse<EstudianteGrupoItem>;

export interface AsignacionSalonItem {
  idAsignacion: number;
  idNodo: number;
  idPeriodo: number;
  idGrupo: number;
  nombreGrupo: string;
  totalEstudiantesGrupo: number;
  idSalon: number;
  nombreSalon: string;
  capacidadSalon: number | null;
  superaCapacidad: boolean;
  idProfesor: number;
  nombreProfesor: string;
  tipoAsignacion: TipoAsignacionSalon;
  diaSemana: DiaClaseFinSemana | null;
  fechaEspecifica: string | null;
  horaInicio: string;
  horaFin: string;
  codocenciaAutorizada: boolean;
  observaciones: string | null;
  activo: boolean;
  esCambioTemporal: boolean;
}

export interface AsignacionSalonRequest {
  idGrupo: number;
  idSalon: number;
  idProfesor: number;
  tipoAsignacion: TipoAsignacionSalon;
  diaSemana?: DiaClaseFinSemana | null;
  fechaEspecifica?: string | null;
  horaInicio: string;
  horaFin: string;
  codocenciaAutorizada?: boolean;
  observaciones?: string | null;
}

export interface ProgramacionFinSemana {
  fecha: string;
  diaSemana: DiaClaseFinSemana | null;
  totalAsignaciones: number;
  totalTemporales: number;
  totalFijasAplicadas: number;
  asignaciones: AsignacionSalonItem[];
}
