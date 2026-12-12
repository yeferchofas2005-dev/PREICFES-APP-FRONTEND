import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AsignacionService } from './asignacion.service';

describe('AsignacionService', () => {
  let service: AsignacionService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(AsignacionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe consultar catalogos y programacion por fecha con parametro fecha', () => {
    service.obtenerCatalogos().subscribe();
    const reqCatalogos = httpMock.expectOne('/api/directivo/asignaciones/catalogos');
    expect(reqCatalogos.request.method).toBe('GET');
    reqCatalogos.flush({});

    service.obtenerProgramacionPorFecha('2026-03-07').subscribe();
    const reqFecha = httpMock.expectOne('/api/directivo/asignaciones/fecha?fecha=2026-03-07');
    expect(reqFecha.request.method).toBe('GET');
    reqFecha.flush({ fecha: '2026-03-07', asignaciones: [] });
  });

  it('debe enviar vinculacion en lote de estudiantes y creacion de asignacion', () => {
    service.vincularEstudiantesAGrupo(1, [4, 5]).subscribe();
    const reqVinc = httpMock.expectOne('/api/directivo/asignaciones/grupos/1/estudiantes');
    expect(reqVinc.request.method).toBe('PUT');
    expect(reqVinc.request.body).toEqual({ idsEstudiantes: [4, 5] });
    reqVinc.flush({});

    service.crearAsignacion({
      idGrupo: 1,
      idSalon: 1,
      idProfesor: 3,
      tipoAsignacion: 'FIJA',
      diaSemana: 'SABADO',
      horaInicio: '08:00',
      horaFin: '12:00'
    }).subscribe();
    const reqCrear = httpMock.expectOne('/api/directivo/asignaciones');
    expect(reqCrear.request.method).toBe('POST');
    reqCrear.flush({});
  });
});
