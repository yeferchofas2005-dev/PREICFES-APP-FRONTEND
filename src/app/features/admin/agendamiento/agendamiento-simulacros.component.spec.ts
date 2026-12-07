import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AgendamientoSimulacrosComponent } from './agendamiento-simulacros.component';
import { AgendamientoService } from '../../../core/services/agendamiento.service';
import { AuthService } from '../../../core/services/auth.service';
import {
  AgendamientoCatalogos,
  AgendamientoItem
} from '../../../core/models/agendamiento.models';

describe('AgendamientoSimulacrosComponent', () => {
  const catalogosMock: AgendamientoCatalogos = {
    periodoActivo: {
      idPeriodo: 1,
      nombre: '2026-1',
      fechaInicio: '2026-01-15',
      fechaFin: '2026-12-31',
      activo: true,
      totalBancos: 1,
      totalSimulacros: 1
    },
    simulacros: [
      {
        idSimulacro: 1,
        nombre: 'Simulacro 2026-1',
        descripcion: 'Primer simulacro',
        tiempoLimiteMinutos: 240,
        idPeriodo: 1,
        nombrePeriodo: '2026-1'
      }
    ],
    nodos: [
      { idNodo: 1, nombre: 'Kennedy Central', localidad: 'KENNEDY' },
      { idNodo: 2, nombre: 'Suba Norte', localidad: 'SUBA' },
      { idNodo: 3, nombre: 'Bosa Porvenir', localidad: 'BOSA' }
    ],
    maxNodosConcurrentesDia: 2,
    duracionSimulacroMinutos: 240
  };

  const agendamientoMock: AgendamientoItem = {
    idAgendamiento: 10,
    idSimulacro: 1,
    nombreSimulacro: 'Simulacro 2026-1',
    tiempoLimiteMinutos: 240,
    idPeriodo: 1,
    nombrePeriodo: '2026-1',
    idNodo: 1,
    nombreNodo: 'Kennedy Central',
    localidadNodo: 'KENNEDY',
    fechaProgramada: '2026-06-06',
    horaInicio: '07:00:00',
    horaFin: '11:00:00',
    estado: 'PROGRAMADO',
    observacion: null,
    fechaCreacion: null,
    fechaActualizacion: null
  };

  let agendamientoServiceMock: {
    obtenerCatalogos: ReturnType<typeof vi.fn>;
    consultarDisponibilidad: ReturnType<typeof vi.fn>;
    listarAgendamientos: ReturnType<typeof vi.fn>;
    agendar: ReturnType<typeof vi.fn>;
    actualizar: ReturnType<typeof vi.fn>;
    cancelar: ReturnType<typeof vi.fn>;
    crearSimulacroRapido: ReturnType<typeof vi.fn>;
    actualizarSimulacroRapido: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    agendamientoServiceMock = {
      obtenerCatalogos: vi.fn().mockReturnValue(of(catalogosMock)),
      consultarDisponibilidad: vi.fn().mockReturnValue(
        of({
          fecha: '2026-06-06',
          maxNodosConcurrentesDia: 2,
          totalNodosOcupados: 1,
          cuposDisponibles: 1,
          nodosOcupados: [{ idNodo: 1, nombre: 'Kennedy Central', localidad: 'KENNEDY' }]
        })
      ),
      listarAgendamientos: vi.fn().mockReturnValue(of([agendamientoMock])),
      agendar: vi.fn(),
      actualizar: vi.fn(),
      cancelar: vi.fn(),
      crearSimulacroRapido: vi.fn(),
      actualizarSimulacroRapido: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [AgendamientoSimulacrosComponent],
      providers: [
        provideRouter([]),
        { provide: AgendamientoService, useValue: agendamientoServiceMock },
        { provide: AuthService, useValue: { logout: vi.fn(), currentUser: () => null } }
      ]
    }).compileComponents();
  });

  it('debe cargar catalogos, parametros y agendamientos al inicializar', () => {
    const fixture = TestBed.createComponent(AgendamientoSimulacrosComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.cargando()).toBe(false);
    expect(component.maxNodosDia()).toBe(2);
    expect(component.duracionDefault()).toBe(240);
    expect(component.totalProgramados()).toBe(1);
  });

  it('debe detectar exceso de cupos al consultar disponibilidad y mostrar error de concurrencia', () => {
    agendamientoServiceMock.agendar.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              message:
                'No es posible agendar: se supera el máximo de 2 nodo(s) concurrente(s). Nodos que ya ocupan esa fecha: Kennedy Central'
            }
          })
      )
    );

    const fixture = TestBed.createComponent(AgendamientoSimulacrosComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.abrirCrear();
    expect(component.form.controls.horaFin.value).toBe('11:00');

    component.form.patchValue({ fechaProgramada: '2026-06-06' });
    component.consultarDisponibilidad('2026-06-06');
    component.toggleNodo(2);
    component.toggleNodo(3);

    expect(component.excedeCuposEnVista()).toBe(true);

    component.guardarAgendamiento();
    expect(component.modalError()).toContain('Kennedy Central');
  });

  it('debe agendar y cancelar correctamente', () => {
    agendamientoServiceMock.agendar.mockReturnValue(of([agendamientoMock]));
    agendamientoServiceMock.cancelar.mockReturnValue(
      of({ ...agendamientoMock, estado: 'CANCELADO' })
    );

    const fixture = TestBed.createComponent(AgendamientoSimulacrosComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.abrirCrear();
    component.form.patchValue({ fechaProgramada: '2026-06-13', horaInicio: '08:00' });
    component.onSimulacroOHoraInicioChange();
    expect(component.form.controls.horaFin.value).toBe('12:00');

    component.toggleNodo(2);
    component.guardarAgendamiento();

    expect(agendamientoServiceMock.agendar).toHaveBeenCalledWith({
      idSimulacro: 1,
      fechaProgramada: '2026-06-13',
      horaInicio: '08:00',
      horaFin: '12:00',
      idsNodos: [2],
      observacion: null
    });
    expect(component.modalAbierto()).toBe(false);

    component.solicitarCancelar(agendamientoMock);
    component.confirmarCancelacion();
    expect(agendamientoServiceMock.cancelar).toHaveBeenCalledWith(10);
  });

  it('debe usar parametro general por defecto al crear simulacro y permitir tiempo personalizado con checklist', () => {
    agendamientoServiceMock.crearSimulacroRapido.mockReturnValue(
      of({
        idSimulacro: 2,
        nombre: 'Simulacro Default',
        descripcion: null,
        tiempoLimiteMinutos: 240,
        idPeriodo: 1,
        nombrePeriodo: '2026-1'
      })
    );
    agendamientoServiceMock.actualizarSimulacroRapido.mockReturnValue(
      of({
        idSimulacro: 1,
        nombre: 'Simulacro Extendido',
        descripcion: null,
        tiempoLimiteMinutos: 360,
        idPeriodo: 1,
        nombrePeriodo: '2026-1'
      })
    );

    const fixture = TestBed.createComponent(AgendamientoSimulacrosComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    // Al abrir creación, checklist desmarcado -> envía tiempoLimiteMinutos: null para usar DURACION_SIMULACRO_MINUTOS
    component.abrirModalSimulacro();
    expect(component.simulacroForm.controls.personalizarDuracion.value).toBe(false);
    expect(component.simulacroForm.controls.tiempoLimiteMinutos.disabled).toBe(true);

    component.simulacroForm.patchValue({ nombre: 'Simulacro Default' });
    component.guardarSimulacroRapido();
    expect(agendamientoServiceMock.crearSimulacroRapido).toHaveBeenCalledWith({
      nombre: 'Simulacro Default',
      descripcion: null,
      tiempoLimiteMinutos: null
    });

    // Al editar y marcar checklist, habilita campo y envía el tiempo personalizado
    component.abrirEditarSimulacro(catalogosMock.simulacros[0]);
    component.simulacroForm.patchValue({ nombre: 'Simulacro Extendido', personalizarDuracion: true });
    component.onPersonalizarDuracionChange();
    expect(component.simulacroForm.controls.tiempoLimiteMinutos.enabled).toBe(true);
    component.simulacroForm.patchValue({ tiempoLimiteMinutos: 360 });
    component.guardarSimulacroRapido();
    expect(agendamientoServiceMock.actualizarSimulacroRapido).toHaveBeenCalledWith(1, {
      nombre: 'Simulacro Extendido',
      descripcion: 'Primer simulacro',
      tiempoLimiteMinutos: 360
    });
  });
});
