import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CoordinadorResumen,
  LocalidadItem,
  LocalidadRequest,
  MiNodoSalones,
  NodoGestion,
  NodoRequest,
  SalonItem,
  SalonRequest
} from '../models/infraestructura.models';

@Injectable({
  providedIn: 'root'
})
export class InfraestructuraService {
  private readonly http = inject(HttpClient);
  private readonly adminLocalidadesUrl = '/api/admin/localidades';
  private readonly adminNodosUrl = '/api/admin/nodos';
  private readonly directivoSalonesUrl = '/api/directivo/salones';

  // ===== ADMIN: Localidades =====

  listarLocalidades(): Observable<LocalidadItem[]> {
    return this.http.get<LocalidadItem[]>(this.adminLocalidadesUrl);
  }

  crearLocalidad(request: LocalidadRequest): Observable<LocalidadItem> {
    return this.http.post<LocalidadItem>(this.adminLocalidadesUrl, request);
  }

  actualizarLocalidad(idLocalidad: number, request: LocalidadRequest): Observable<LocalidadItem> {
    return this.http.put<LocalidadItem>(`${this.adminLocalidadesUrl}/${idLocalidad}`, request);
  }

  // ===== ADMIN: Nodos y Coordinadores =====

  listarNodos(): Observable<NodoGestion[]> {
    return this.http.get<NodoGestion[]>(this.adminNodosUrl);
  }

  crearNodo(request: NodoRequest): Observable<NodoGestion> {
    return this.http.post<NodoGestion>(this.adminNodosUrl, request);
  }

  actualizarNodo(idNodo: number, request: NodoRequest): Observable<NodoGestion> {
    return this.http.put<NodoGestion>(`${this.adminNodosUrl}/${idNodo}`, request);
  }

  cambiarEstadoNodo(idNodo: number, activo: boolean): Observable<NodoGestion> {
    return this.http.patch<NodoGestion>(`${this.adminNodosUrl}/${idNodo}/estado`, { activo });
  }

  listarCoordinadores(): Observable<CoordinadorResumen[]> {
    return this.http.get<CoordinadorResumen[]>(`${this.adminNodosUrl}/coordinadores`);
  }

  asignarCoordinadores(idNodo: number, idsCoordinadores: number[]): Observable<NodoGestion> {
    return this.http.put<NodoGestion>(`${this.adminNodosUrl}/${idNodo}/coordinadores`, {
      idsCoordinadores
    });
  }

  // ===== ADMIN: Salones por nodo =====

  listarSalonesDeNodo(idNodo: number): Observable<SalonItem[]> {
    return this.http.get<SalonItem[]>(`${this.adminNodosUrl}/${idNodo}/salones`);
  }

  crearSalonEnNodo(idNodo: number, request: SalonRequest): Observable<SalonItem> {
    return this.http.post<SalonItem>(`${this.adminNodosUrl}/${idNodo}/salones`, request);
  }

  actualizarSalonDeNodo(
    idNodo: number,
    idSalon: number,
    request: SalonRequest
  ): Observable<SalonItem> {
    return this.http.put<SalonItem>(`${this.adminNodosUrl}/${idNodo}/salones/${idSalon}`, request);
  }

  cambiarEstadoSalonDeNodo(
    idNodo: number,
    idSalon: number,
    activo: boolean
  ): Observable<SalonItem> {
    return this.http.patch<SalonItem>(
      `${this.adminNodosUrl}/${idNodo}/salones/${idSalon}/estado`,
      { activo }
    );
  }

  // ===== DIRECTIVO (Coordinador): Salones de su nodo =====

  obtenerMiNodoConSalones(): Observable<MiNodoSalones> {
    return this.http.get<MiNodoSalones>(`${this.directivoSalonesUrl}/mi-nodo`);
  }

  crearSalonEnMiNodo(request: SalonRequest): Observable<SalonItem> {
    return this.http.post<SalonItem>(this.directivoSalonesUrl, request);
  }

  actualizarSalonEnMiNodo(idSalon: number, request: SalonRequest): Observable<SalonItem> {
    return this.http.put<SalonItem>(`${this.directivoSalonesUrl}/${idSalon}`, request);
  }

  cambiarEstadoSalonEnMiNodo(idSalon: number, activo: boolean): Observable<SalonItem> {
    return this.http.patch<SalonItem>(`${this.directivoSalonesUrl}/${idSalon}/estado`, { activo });
  }
}
