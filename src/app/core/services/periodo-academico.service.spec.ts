import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PeriodoAcademicoService } from './periodo-academico.service';
import { PeriodoAcademico } from '../models/periodo-academico.models';

describe('PeriodoAcademicoService', () => {
  let service: PeriodoAcademicoService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(PeriodoAcademicoService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe listar y crear periodos academicos', () => {
    const mockLista: PeriodoAcademico[] = [
      {
        idPeriodo: 1,
        nombre: '2026-1',
        fechaInicio: '2026-01-15',
        fechaFin: '2026-06-30',
        activo: true,
        totalBancos: 1,
        totalSimulacros: 1
      }
    ];

    let lista: PeriodoAcademico[] = [];
    service.listarPeriodos().subscribe((data) => (lista = data));
    const getReq = httpMock.expectOne('/api/admin/periodos');
    expect(getReq.request.method).toBe('GET');
    getReq.flush(mockLista);
    expect(lista).toEqual(mockLista);

    const payload = {
      nombre: '2026-2',
      fechaInicio: '2026-07-01',
      fechaFin: '2026-12-15',
      activo: false
    };
    let creado: PeriodoAcademico | undefined;
    service.crearPeriodo(payload).subscribe((res) => (creado = res));
    const postReq = httpMock.expectOne('/api/admin/periodos');
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual(payload);
    postReq.flush({ ...payload, idPeriodo: 2, activo: false, totalBancos: 0, totalSimulacros: 0 });
    expect(creado?.idPeriodo).toBe(2);
  });

  it('debe actualizar y cambiar estado de un periodo', () => {
    service
      .actualizarPeriodo(1, {
        nombre: '2026-1',
        fechaInicio: '2026-01-15',
        fechaFin: '2026-07-15',
        activo: true
      })
      .subscribe();
    const putReq = httpMock.expectOne('/api/admin/periodos/1');
    expect(putReq.request.method).toBe('PUT');
    putReq.flush({});

    service.cambiarEstado(1, false).subscribe();
    const patchReq = httpMock.expectOne('/api/admin/periodos/1/estado');
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({ activo: false });
    patchReq.flush({});
  });
});
