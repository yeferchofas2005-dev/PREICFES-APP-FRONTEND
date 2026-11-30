export interface PeriodoAcademico {
  idPeriodo: number;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  activo: boolean;
  totalBancos: number;
  totalSimulacros: number;
}

export interface PeriodoAcademicoRequest {
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  activo?: boolean;
}
