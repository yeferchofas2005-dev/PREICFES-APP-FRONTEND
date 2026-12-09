import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AgendamientoService } from './agendamiento.service';

describe('AgendamientoService', () => {
  let service: AgendamientoService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(AgendamientoService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe consultar catalogos y disponibilidad por fecha', () => {
    service.obtenerCatalogos().subscribe();
    const catReq = httpMock.expectOne('/api/admin/agendamientos/catalogos');
    expect(catReq.request.method).toBe('GET');
    catReq.flush({
      periodoActivo: null,
      simulacros: [],
      nodos: [],
      maxNodosConcurrentesDia: 2,
      duracionSimulacroMinutos: 240
    });

    service.consultarDisponibilidad('2026-06-06').subscribe();
    const dispReq = httpMock.expectOne('/api/admin/agendamientos/disponibilidad?fecha=2026-06-06');
    expect(dispReq.request.method).toBe('GET');
    dispReq.flush({
      fecha: '2026-06-06',
      maxNodosConcurrentesDia: 2,
      totalNodosOcupados: 0,
      cuposDisponibles: 2,
      nodosOcupados: []
    });
  });

  it('debe agendar, actualizar y cancelar agendamientos', () => {
    service
      .agendar({
        idSimulacro: 1,
        fechaProgramada: '2026-06-06',
        horaInicio: '08:00',
        horaFin: '12:00',
        idsNodos: [1, 2]
      })
      .subscribe();
    const postReq = httpMock.expectOne('/api/admin/agendamientos');
    expect(postReq.request.method).toBe('POST');
    postReq.flush([]);

    service
      .actualizar(10, {
        idNodo: 2,
        fechaProgramada: '2026-06-07',
        horaInicio: '08:00',
        horaFin: '12:00'
      })
      .subscribe();
    const putReq = httpMock.expectOne('/api/admin/agendamientos/10');
    expect(putReq.request.method).toBe('PUT');
    putReq.flush({});

    service.cancelar(10).subscribe();
    const patchReq = httpMock.expectOne('/api/admin/agendamientos/10/cancelar');
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush({});

    service
      .crearSimulacroRapido({ nombre: 'Simulacro Nuevo', tiempoLimiteMinutos: null })
      .subscribe();
    const simPostReq = httpMock.expectOne('/api/admin/agendamientos/simulacros');
    expect(simPostReq.request.method).toBe('POST');
    simPostReq.flush({});

    service
      .actualizarSimulacroRapido(5, { nombre: 'Simulacro Editado', tiempoLimiteMinutos: 360 })
      .subscribe();
    const simPutReq = httpMock.expectOne('/api/admin/agendamientos/simulacros/5');
    expect(simPutReq.request.method).toBe('PUT');
    simPutReq.flush({});
  });

  it('debe consultar catalogos y eventos de calendario en solo lectura', () => {
    service.obtenerCatalogosCalendario().subscribe();
    const catCalReq = httpMock.expectOne('/api/profesor/calendario-simulacros/catalogos');
    expect(catCalReq.request.method).toBe('GET');
    catCalReq.flush({
      periodoActivo: null,
      periodos: [],
      simulacros: [],
      nodos: [],
      maxNodosConcurrentesDia: 3,
      duracionSimulacroMinutos: 240
    });

    service.listarCalendario({ idPeriodo: 1, estado: 'PROGRAMADO' }).subscribe();
    const listCalReq = httpMock.expectOne(
      '/api/profesor/calendario-simulacros?idPeriodo=1&estado=PROGRAMADO'
    );
    expect(listCalReq.request.method).toBe('GET');
    listCalReq.flush([]);
  });
});
