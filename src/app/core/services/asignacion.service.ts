import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AsignacionCatalogos,
  AsignacionSalonItem,
  AsignacionSalonRequest,
  EstudianteGrupoItem,
  GrupoAsignacionItem,
  GrupoRequest,
  ProgramacionFinSemana
} from '../models/asignacion.models';
import { PaginaResponse } from '../models/user-management.models';

@Injectable({
  providedIn: 'root'
})
export class AsignacionService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/directivo/asignaciones';

  obtenerCatalogos(): Observable<AsignacionCatalogos> {
    return this.http.get<AsignacionCatalogos>(`${this.baseUrl}/catalogos`);
  }

  // ===== Grupos y Estudiantes =====

  listarGrupos(): Observable<GrupoAsignacionItem[]> {
    return this.http.get<GrupoAsignacionItem[]>(`${this.baseUrl}/grupos`);
  }

  crearGrupo(request: GrupoRequest): Observable<GrupoAsignacionItem> {
    return this.http.post<GrupoAsignacionItem>(`${this.baseUrl}/grupos`, request);
  }

  actualizarGrupo(idGrupo: number, request: GrupoRequest): Observable<GrupoAsignacionItem> {
    return this.http.put<GrupoAsignacionItem>(`${this.baseUrl}/grupos/${idGrupo}`, request);
  }

  cambiarEstadoGrupo(idGrupo: number, activo: boolean): Observable<GrupoAsignacionItem> {
    return this.http.patch<GrupoAsignacionItem>(`${this.baseUrl}/grupos/${idGrupo}/estado`, { activo });
  }

  listarEstudiantesNodo(filtros: {
    busqueda?: string;
    idGrupo?: number | null;
    soloSinGrupo?: boolean;
    page?: number;
    size?: number;
  }): Observable<PaginaResponse<EstudianteGrupoItem>> {
    let params = new HttpParams()
      .set('page', String(filtros.page ?? 0))
      .set('size', String(filtros.size ?? 15))
      .set('soloSinGrupo', String(Boolean(filtros.soloSinGrupo)));

    if (filtros.busqueda && filtros.busqueda.trim()) {
      params = params.set('busqueda', filtros.busqueda.trim());
    }
    if (!filtros.soloSinGrupo && filtros.idGrupo != null) {
      params = params.set('idGrupo', String(filtros.idGrupo));
    }

    return this.http.get<PaginaResponse<EstudianteGrupoItem>>(`${this.baseUrl}/estudiantes`, { params });
  }

  vincularEstudiantesAGrupo(idGrupo: number, idsEstudiantes: number[]): Observable<GrupoAsignacionItem> {
    return this.http.put<GrupoAsignacionItem>(`${this.baseUrl}/grupos/${idGrupo}/estudiantes`, {
      idsEstudiantes
    });
  }

  removerEstudiantesDeGrupo(idGrupo: number, idsEstudiantes: number[]): Observable<GrupoAsignacionItem> {
    return this.http.post<GrupoAsignacionItem>(`${this.baseUrl}/grupos/${idGrupo}/estudiantes/remover`, {
      idsEstudiantes
    });
  }

  // ===== Asignaciones Fijas y Temporales =====

  listarAsignacionesFijas(): Observable<AsignacionSalonItem[]> {
    return this.http.get<AsignacionSalonItem[]>(`${this.baseUrl}/fijas`);
  }

  listarAsignacionesTemporales(): Observable<AsignacionSalonItem[]> {
    return this.http.get<AsignacionSalonItem[]>(`${this.baseUrl}/temporales`);
  }

  obtenerProgramacionPorFecha(fecha: string): Observable<ProgramacionFinSemana> {
    const params = new HttpParams().set('fecha', fecha);
    return this.http.get<ProgramacionFinSemana>(`${this.baseUrl}/fecha`, { params });
  }

  crearAsignacion(request: AsignacionSalonRequest): Observable<AsignacionSalonItem> {
    return this.http.post<AsignacionSalonItem>(this.baseUrl, request);
  }

  actualizarAsignacion(idAsignacion: number, request: AsignacionSalonRequest): Observable<AsignacionSalonItem> {
    return this.http.put<AsignacionSalonItem>(`${this.baseUrl}/${idAsignacion}`, request);
  }

  cambiarEstadoAsignacion(idAsignacion: number, activo: boolean): Observable<AsignacionSalonItem> {
    return this.http.patch<AsignacionSalonItem>(`${this.baseUrl}/${idAsignacion}/estado`, { activo });
  }
}
