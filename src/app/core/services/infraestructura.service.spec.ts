import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { InfraestructuraService } from './infraestructura.service';

describe('InfraestructuraService', () => {
  let service: InfraestructuraService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(InfraestructuraService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe consultar y modificar localidades, nodos y coordinadores para ADMIN', () => {
    service.listarLocalidades().subscribe();
    const locReq = httpMock.expectOne('/api/admin/localidades');
    expect(locReq.request.method).toBe('GET');
    locReq.flush([]);

    service.crearLocalidad({ nombre: 'TEUSAQUILLO' }).subscribe();
    const postLoc = httpMock.expectOne('/api/admin/localidades');
    expect(postLoc.request.method).toBe('POST');
    postLoc.flush({});

    service.asignarCoordinadores(1, [2, 5]).subscribe();
    const putCoords = httpMock.expectOne('/api/admin/nodos/1/coordinadores');
    expect(putCoords.request.method).toBe('PUT');
    expect(putCoords.request.body).toEqual({ idsCoordinadores: [2, 5] });
    putCoords.flush({});
  });

  it('debe gestionar salones del nodo propio para DIRECTIVO', () => {
    service.obtenerMiNodoConSalones().subscribe();
    const getMi = httpMock.expectOne('/api/directivo/salones/mi-nodo');
    expect(getMi.request.method).toBe('GET');
    getMi.flush({ nodo: {}, salones: [] });

    service.crearSalonEnMiNodo({ nombre: 'Aula 105', capacidad: 30, activo: true }).subscribe();
    const postSalon = httpMock.expectOne('/api/directivo/salones');
    expect(postSalon.request.method).toBe('POST');
    postSalon.flush({});

    service.cambiarEstadoSalonEnMiNodo(10, false).subscribe();
    const patchSalon = httpMock.expectOne('/api/directivo/salones/10/estado');
    expect(patchSalon.request.method).toBe('PATCH');
    expect(patchSalon.request.body).toEqual({ activo: false });
    patchSalon.flush({});
  });
});
