import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  PeriodoAcademico,
  PeriodoAcademicoRequest
} from '../models/periodo-academico.models';

@Injectable({
  providedIn: 'root'
})
export class PeriodoAcademicoService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/admin/periodos';

  listarPeriodos(): Observable<PeriodoAcademico[]> {
    return this.http.get<PeriodoAcademico[]>(this.baseUrl);
  }

  obtenerPeriodoActivo(): Observable<PeriodoAcademico> {
    return this.http.get<PeriodoAcademico>(`${this.baseUrl}/activo`);
  }

  crearPeriodo(request: PeriodoAcademicoRequest): Observable<PeriodoAcademico> {
    return this.http.post<PeriodoAcademico>(this.baseUrl, request);
  }

  actualizarPeriodo(idPeriodo: number, request: PeriodoAcademicoRequest): Observable<PeriodoAcademico> {
    return this.http.put<PeriodoAcademico>(`${this.baseUrl}/${idPeriodo}`, request);
  }

  cambiarEstado(idPeriodo: number, activo: boolean): Observable<PeriodoAcademico> {
    return this.http.patch<PeriodoAcademico>(`${this.baseUrl}/${idPeriodo}/estado`, { activo });
  }
}
