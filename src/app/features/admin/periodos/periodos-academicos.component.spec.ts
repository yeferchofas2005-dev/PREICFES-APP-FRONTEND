import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { PeriodosAcademicosComponent } from './periodos-academicos.component';
import { PeriodoAcademicoService } from '../../../core/services/periodo-academico.service';
import { AuthService } from '../../../core/services/auth.service';
import { PeriodoAcademico } from '../../../core/models/periodo-academico.models';

describe('PeriodosAcademicosComponent', () => {
  const periodosMock: PeriodoAcademico[] = [
    {
      idPeriodo: 1,
      nombre: '2026-1',
      fechaInicio: '2026-01-15',
      fechaFin: '2026-06-30',
      activo: true,
      totalBancos: 2,
      totalSimulacros: 1
    },
    {
      idPeriodo: 2,
      nombre: '2025-2',
      fechaInicio: '2025-07-01',
      fechaFin: '2025-12-15',
      activo: false,
      totalBancos: 4,
      totalSimulacros: 3
    }
  ];

  let periodoServiceMock: {
    listarPeriodos: ReturnType<typeof vi.fn>;
    crearPeriodo: ReturnType<typeof vi.fn>;
    actualizarPeriodo: ReturnType<typeof vi.fn>;
    cambiarEstado: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    periodoServiceMock = {
      listarPeriodos: vi.fn().mockReturnValue(of(periodosMock)),
      crearPeriodo: vi.fn(),
      actualizarPeriodo: vi.fn(),
      cambiarEstado: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [PeriodosAcademicosComponent],
      providers: [
        provideRouter([]),
        { provide: PeriodoAcademicoService, useValue: periodoServiceMock },
        { provide: AuthService, useValue: { logout: vi.fn(), currentUser: () => null } }
      ]
    }).compileComponents();
  });

  it('debe cargar periodos e identificar el periodo activo', () => {
    const fixture = TestBed.createComponent(PeriodosAcademicosComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.cargando()).toBe(false);
    expect(component.totalPeriodos()).toBe(2);
    expect(component.periodoActivo()?.nombre).toBe('2026-1');
  });

  it('debe validar fechaInicio < fechaFin y crear periodo valido', () => {
    const nuevo: PeriodoAcademico = {
      idPeriodo: 3,
      nombre: '2026-2',
      fechaInicio: '2026-07-01',
      fechaFin: '2026-12-15',
      activo: false,
      totalBancos: 0,
      totalSimulacros: 0
    };
    periodoServiceMock.crearPeriodo.mockReturnValue(of(nuevo));

    const fixture = TestBed.createComponent(PeriodosAcademicosComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.abrirCrear();
    component.form.patchValue({
      nombre: '2026-2',
      fechaInicio: '2026-08-01',
      fechaFin: '2026-07-01',
      activo: false
    });
    expect(component.form.invalid).toBe(true);
    expect(component.form.errors?.['rangoFechasInvalido']).toBe(true);

    component.form.patchValue({
      fechaInicio: '2026-07-01',
      fechaFin: '2026-12-15'
    });
    expect(component.form.valid).toBe(true);

    component.guardarFormulario();

    expect(periodoServiceMock.crearPeriodo).toHaveBeenCalledWith({
      nombre: '2026-2',
      fechaInicio: '2026-07-01',
      fechaFin: '2026-12-15',
      activo: false
    });
    expect(component.modalAbierto()).toBe(false);
    expect(component.mensajeExito()).toContain('2026-2');
  });

  it('debe cambiar estado con confirmacion y manejar errores', () => {
    periodoServiceMock.cambiarEstado.mockReturnValue(
      of({ ...periodosMock[1], activo: true })
    );

    const fixture = TestBed.createComponent(PeriodosAcademicosComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.solicitarCambioEstado(periodosMock[1]);
    expect(component.confirmacionCambio()?.activar).toBe(true);

    component.confirmarCambioEstado();
    expect(periodoServiceMock.cambiarEstado).toHaveBeenCalledWith(2, true);
    expect(component.confirmacionCambio()).toBeNull();

    periodoServiceMock.crearPeriodo.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { message: 'Ya existe un periodo académico con el nombre: 2026-1' }
          })
      )
    );
    component.abrirCrear();
    component.form.patchValue({
      nombre: '2026-1',
      fechaInicio: '2026-01-15',
      fechaFin: '2026-06-30',
      activo: false
    });
    component.guardarFormulario();
    expect(component.mensajeError()).toContain('Ya existe un periodo académico');
  });

  it('debe filtrar periodos por estado y busqueda', () => {
    const fixture = TestBed.createComponent(PeriodosAcademicosComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.filtroEstado.set('CERRADOS');
    expect(component.periodosFiltrados()).toHaveLength(1);
    expect(component.periodosFiltrados()[0].nombre).toBe('2025-2');

    component.filtroEstado.set('TODOS');
    component.busqueda.set('2026');
    expect(component.periodosFiltrados()).toHaveLength(1);
    expect(component.periodosFiltrados()[0].nombre).toBe('2026-1');
  });
});
