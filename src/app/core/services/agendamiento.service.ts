import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AgendamientoActualizarRequest,
  AgendamientoCatalogos,
  AgendamientoCrearRequest,
  AgendamientoFiltro,
  AgendamientoItem,
  CalendarioCatalogos,
  CalendarioFiltro,
  DisponibilidadFecha,
  SimulacroCrearRapidoRequest,
  SimulacroResumen
} from '../models/agendamiento.models';

@Injectable({
  providedIn: 'root'
})
export class AgendamientoService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/admin/agendamientos';
  private readonly calendarioUrl = '/api/profesor/calendario-simulacros';

  obtenerCatalogos(): Observable<AgendamientoCatalogos> {
    return this.http.get<AgendamientoCatalogos>(`${this.baseUrl}/catalogos`);
  }

  obtenerCatalogosCalendario(): Observable<CalendarioCatalogos> {
    return this.http.get<CalendarioCatalogos>(`${this.calendarioUrl}/catalogos`);
  }

  listarCalendario(filtro: CalendarioFiltro = {}): Observable<AgendamientoItem[]> {
    let params = new HttpParams();
    if (filtro.fechaDesde) params = params.set('fechaDesde', filtro.fechaDesde);
    if (filtro.fechaHasta) params = params.set('fechaHasta', filtro.fechaHasta);
    if (filtro.idNodo != null) params = params.set('idNodo', String(filtro.idNodo));
    if (filtro.idSimulacro != null) params = params.set('idSimulacro', String(filtro.idSimulacro));
    if (filtro.idPeriodo != null) params = params.set('idPeriodo', String(filtro.idPeriodo));
    if (filtro.estado) params = params.set('estado', filtro.estado);
    return this.http.get<AgendamientoItem[]>(this.calendarioUrl, { params });
  }

  consultarDisponibilidad(fecha: string): Observable<DisponibilidadFecha> {
    const params = new HttpParams().set('fecha', fecha);
    return this.http.get<DisponibilidadFecha>(`${this.baseUrl}/disponibilidad`, { params });
  }

  listarAgendamientos(filtro: AgendamientoFiltro = {}): Observable<AgendamientoItem[]> {
    let params = new HttpParams();
    if (filtro.fechaDesde) params = params.set('fechaDesde', filtro.fechaDesde);
    if (filtro.fechaHasta) params = params.set('fechaHasta', filtro.fechaHasta);
    if (filtro.idNodo != null) params = params.set('idNodo', String(filtro.idNodo));
    if (filtro.idSimulacro != null) params = params.set('idSimulacro', String(filtro.idSimulacro));
    if (filtro.estado) params = params.set('estado', filtro.estado);
    return this.http.get<AgendamientoItem[]>(this.baseUrl, { params });
  }

  agendar(request: AgendamientoCrearRequest): Observable<AgendamientoItem[]> {
    return this.http.post<AgendamientoItem[]>(this.baseUrl, request);
  }

  actualizar(idAgendamiento: number, request: AgendamientoActualizarRequest): Observable<AgendamientoItem> {
    return this.http.put<AgendamientoItem>(`${this.baseUrl}/${idAgendamiento}`, request);
  }

  cancelar(idAgendamiento: number): Observable<AgendamientoItem> {
    return this.http.patch<AgendamientoItem>(`${this.baseUrl}/${idAgendamiento}/cancelar`, {});
  }

  crearSimulacroRapido(request: SimulacroCrearRapidoRequest): Observable<SimulacroResumen> {
    return this.http.post<SimulacroResumen>(`${this.baseUrl}/simulacros`, request);
  }

  actualizarSimulacroRapido(
    idSimulacro: number,
    request: SimulacroCrearRapidoRequest
  ): Observable<SimulacroResumen> {
    return this.http.put<SimulacroResumen>(`${this.baseUrl}/simulacros/${idSimulacro}`, request);
  }
}
