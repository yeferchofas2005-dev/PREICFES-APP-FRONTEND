import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { SalonesCoordinadorComponent } from './salones-coordinador.component';
import { InfraestructuraService } from '../../../core/services/infraestructura.service';
import { AsignacionService } from '../../../core/services/asignacion.service';
import { AuthService } from '../../../core/services/auth.service';
import { MiNodoSalones, SalonItem } from '../../../core/models/infraestructura.models';
import {
  AsignacionCatalogos,
  AsignacionSalonItem,
  GrupoAsignacionItem,
  ProgramacionFinSemana
} from '../../../core/models/asignacion.models';

describe('SalonesCoordinadorComponent', () => {
  const salonMock: SalonItem = {
    idSalon: 1,
    idNodo: 1,
    nombreNodo: 'Kennedy Central',
    nombre: 'Salón 101',
    capacidad: 35,
    activo: true,
    fechaCreacion: null,
    fechaActualizacion: null
  };

  const miNodoMock: MiNodoSalones = {
    nodo: {
      idNodo: 1,
      idLocalidad: 1,
      nombreLocalidad: 'KENNEDY',
      nombre: 'Kennedy Central',
      descripcion: 'Sede principal',
      activo: true,
      totalSalones: 1,
      salonesActivos: 1,
      coordinadores: []
    },
    salones: [salonMock]
  };

  const catalogosMock: AsignacionCatalogos = {
    idNodo: 1,
    nombreNodo: 'Kennedy Central',
    idPeriodoActivo: 1,
    nombrePeriodoActivo: '2026-1',
    fechaInicioPeriodo: '2026-01-15',
    fechaFinPeriodo: '2026-06-30',
    permitirCodocenciaSalon: false,
    salones: [salonMock],
    profesores: [
      {
        idUsuario: 3,
        nombres: 'Juan',
        apellidos: 'Profesor',
        documento: '100000003',
        correo: 'profesor@preicfes.com'
      }
    ]
  };

  const grupoMock: GrupoAsignacionItem = {
    idGrupo: 1,
    idNodo: 1,
    idPeriodo: 1,
    nombrePeriodo: '2026-1',
    idProfesorBase: 3,
    nombreProfesorBase: 'Juan Profesor',
    nombre: 'Kennedy-1001',
    activo: true,
    totalEstudiantes: 1
  };

  const asignacionBaseMock: AsignacionSalonItem = {
    idAsignacion: 1,
    idNodo: 1,
    idPeriodo: 1,
    idGrupo: 1,
    nombreGrupo: 'Kennedy-1001',
    totalEstudiantesGrupo: 1,
    idSalon: 1,
    nombreSalon: 'Salón 101',
    capacidadSalon: 35,
    superaCapacidad: false,
    idProfesor: 3,
    nombreProfesor: 'Juan Profesor',
    tipoAsignacion: 'FIJA',
    diaSemana: 'SABADO',
    fechaEspecifica: null,
    horaInicio: '08:00:00',
    horaFin: '12:00:00',
    codocenciaAutorizada: false,
    observaciones: null,
    activo: true,
    esCambioTemporal: false
  };

  const programacionMock: ProgramacionFinSemana = {
    fecha: '2026-03-07',
    diaSemana: 'SABADO',
    totalAsignaciones: 1,
    totalTemporales: 0,
    totalFijasAplicadas: 1,
    asignaciones: [asignacionBaseMock]
  };

  let infraServiceMock: {
    obtenerMiNodoConSalones: ReturnType<typeof vi.fn>;
    crearSalonEnMiNodo: ReturnType<typeof vi.fn>;
    actualizarSalonEnMiNodo: ReturnType<typeof vi.fn>;
    cambiarEstadoSalonEnMiNodo: ReturnType<typeof vi.fn>;
  };

  let asignacionServiceMock: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(async () => {
    infraServiceMock = {
      obtenerMiNodoConSalones: vi.fn().mockReturnValue(of(miNodoMock)),
      crearSalonEnMiNodo: vi.fn().mockReturnValue(
        of({ ...salonMock, idSalon: 2, nombre: 'Salón 102', capacidad: 28 })
      ),
      actualizarSalonEnMiNodo: vi.fn(),
      cambiarEstadoSalonEnMiNodo: vi.fn().mockReturnValue(of({ ...salonMock, activo: false }))
    };

    asignacionServiceMock = {
      obtenerCatalogos: vi.fn().mockReturnValue(of(catalogosMock)),
      listarGrupos: vi.fn().mockReturnValue(of([grupoMock])),
      listarAsignacionesFijas: vi.fn().mockReturnValue(of([asignacionBaseMock])),
      listarAsignacionesTemporales: vi.fn().mockReturnValue(of([])),
      obtenerProgramacionPorFecha: vi.fn().mockReturnValue(of(programacionMock)),
      listarEstudiantesNodo: vi.fn().mockReturnValue(
        of({
          contenido: [
            {
              idUsuario: 4,
              nombres: 'Maria',
              apellidos: 'Estudiante',
              documento: '100000004',
              correo: 'est@preicfes.com',
              activo: true,
              idGrupo: null,
              nombreGrupo: null
            }
          ],
          paginaActual: 0,
          tamanoPagina: 15,
          totalElementos: 1,
          totalPaginas: 1,
          ultima: true
        })
      ),
      crearAsignacion: vi.fn().mockReturnValue(
        of({ ...asignacionBaseMock, idAsignacion: 10, tipoAsignacion: 'TEMPORAL', esCambioTemporal: true })
      ),
      vincularEstudiantesAGrupo: vi.fn().mockReturnValue(of({ ...grupoMock, totalEstudiantes: 2 }))
    };

    await TestBed.configureTestingModule({
      imports: [SalonesCoordinadorComponent],
      providers: [
        provideRouter([]),
        { provide: InfraestructuraService, useValue: infraServiceMock },
        { provide: AsignacionService, useValue: asignacionServiceMock },
        { provide: AuthService, useValue: { logout: vi.fn(), currentUser: () => null } }
      ]
    }).compileComponents();
  });

  it('debe cargar el nodo, salones, grupos y asignaciones base del coordinador', () => {
    const fixture = TestBed.createComponent(SalonesCoordinadorComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.cargando()).toBe(false);
    expect(component.miNodo()?.nombre).toBe('Kennedy Central');
    expect(component.totalActivos()).toBe(1);
    expect(component.capacidadTotalActiva()).toBe(35);
    expect(component.totalGruposActivos()).toBe(1);
    expect(component.totalFijasActivas()).toBe(1);
    expect(component.asignacionesDeSalon(1).length).toBe(1);
  });

  it('debe crear salon en mi nodo y mostrar error si falla', () => {
    const fixture = TestBed.createComponent(SalonesCoordinadorComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.abrirCrear();
    component.form.patchValue({ nombre: 'Salón 102', capacidad: 28, activo: true });
    component.guardarSalon();

    expect(infraServiceMock.crearSalonEnMiNodo).toHaveBeenCalledWith({
      nombre: 'Salón 102',
      capacidad: 28,
      activo: true
    });
    expect(component.modalAbierto()).toBe(false);

    infraServiceMock.crearSalonEnMiNodo.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'Salon duplicado' } }))
    );
    component.abrirCrear();
    component.form.patchValue({ nombre: 'Salón 101', capacidad: 30 });
    component.guardarSalon();
    expect(component.modalError()).toBe('Salon duplicado');
  });

  it('debe abrir cambio temporal de fin de semana, manejar 409 y vincular estudiantes en lote', () => {
    const fixture = TestBed.createComponent(SalonesCoordinadorComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.abrirCambioTemporalDesdeBase(asignacionBaseMock);
    expect(component.modalAsignacionAbierto()).toBe(true);
    expect(component.tipoAsignacionForm()).toBe('TEMPORAL');

    asignacionServiceMock['crearAsignacion'].mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Salón ocupado en esa franja' } }))
    );
    component.guardarAsignacion();
    expect(component.modalError()).toBe('Salón ocupado en esa franja');

    component.toggleSeleccionEstudiante(4);
    component.vincularSeleccionadosAGrupo();
    expect(asignacionServiceMock['vincularEstudiantesAGrupo']).toHaveBeenCalledWith(1, [4]);
    expect(component.estudiantesSeleccionados()).toEqual([]);
  });
});
