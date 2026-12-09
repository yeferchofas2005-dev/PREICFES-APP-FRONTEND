import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { CalendarioSimulacrosComponent } from './calendario-simulacros.component';
import { AgendamientoService } from '../../core/services/agendamiento.service';
import { AuthService } from '../../core/services/auth.service';
import { AgendamientoItem, CalendarioCatalogos } from '../../core/models/agendamiento.models';
import { Usuario } from '../../core/models/auth.models';

describe('CalendarioSimulacrosComponent', () => {
  const catalogosMock: CalendarioCatalogos = {
    periodoActivo: {
      idPeriodo: 1,
      nombre: '2026-1',
      fechaInicio: '2026-01-15',
      fechaFin: '2026-06-30',
      activo: true,
      totalBancos: 1,
      totalSimulacros: 1
    },
    periodos: [
      {
        idPeriodo: 1,
        nombre: '2026-1',
        fechaInicio: '2026-01-15',
        fechaFin: '2026-06-30',
        activo: true,
        totalBancos: 1,
        totalSimulacros: 1
      }
    ],
    simulacros: [
      {
        idSimulacro: 1,
        nombre: 'Simulacro Diagnostico',
        descripcion: null,
        tiempoLimiteMinutos: 240,
        idPeriodo: 1,
        nombrePeriodo: '2026-1'
      }
    ],
    nodos: [
      { idNodo: 1, nombre: 'Kennedy Central', localidad: 'KENNEDY' },
      { idNodo: 2, nombre: 'Nodo Suba', localidad: 'SUBA' }
    ],
    maxNodosConcurrentesDia: 3,
    duracionSimulacroMinutos: 240
  };

  const eventosMock: AgendamientoItem[] = [
    {
      idAgendamiento: 101,
      idSimulacro: 1,
      nombreSimulacro: 'Simulacro Diagnostico',
      tiempoLimiteMinutos: 240,
      idPeriodo: 1,
      nombrePeriodo: '2026-1',
      idNodo: 1,
      nombreNodo: 'Kennedy Central',
      localidadNodo: 'KENNEDY',
      fechaProgramada: '2026-06-13',
      horaInicio: '08:00:00',
      horaFin: '12:00:00',
      estado: 'PROGRAMADO',
      observacion: 'Llevar documento de identidad',
      fechaCreacion: null,
      fechaActualizacion: null
    },
    {
      idAgendamiento: 102,
      idSimulacro: 1,
      nombreSimulacro: 'Simulacro Diagnostico',
      tiempoLimiteMinutos: 240,
      idPeriodo: 1,
      nombrePeriodo: '2026-1',
      idNodo: 2,
      nombreNodo: 'Nodo Suba',
      localidadNodo: 'SUBA',
      fechaProgramada: '2026-06-13',
      horaInicio: '08:00:00',
      horaFin: '12:00:00',
      estado: 'PROGRAMADO',
      observacion: null,
      fechaCreacion: null,
      fechaActualizacion: null
    }
  ];

  const profesorMock: Usuario = {
    idUsuario: 3,
    nombres: 'Juan',
    apellidos: 'Profesor',
    documento: '100000003',
    correo: 'profesor@preicfes.com',
    telefono: '3000000000',
    activo: true,
    rol: { idRol: 3, nombre: 'PROFESOR' },
    nodo: { idNodo: 1, nombre: 'Kennedy Central', localidad: 'KENNEDY' }
  };

  let agendamientoServiceMock: {
    obtenerCatalogosCalendario: ReturnType<typeof vi.fn>;
    listarCalendario: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    agendamientoServiceMock = {
      obtenerCatalogosCalendario: vi.fn().mockReturnValue(of(catalogosMock)),
      listarCalendario: vi.fn().mockReturnValue(of(eventosMock))
    };

    await TestBed.configureTestingModule({
      imports: [CalendarioSimulacrosComponent],
      providers: [
        provideRouter([]),
        { provide: AgendamientoService, useValue: agendamientoServiceMock },
        { provide: AuthService, useValue: { logout: vi.fn(), currentUser: () => profesorMock } }
      ]
    }).compileComponents();
  });

  it('debe cargar catalogos y eventos de todos los nodos y resaltar Mi nodo', () => {
    const fixture = TestBed.createComponent(CalendarioSimulacrosComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    expect(component.cargando()).toBe(false);
    expect(component.eventosFiltrados()).toHaveLength(2);
    expect(component.esMiNodo(eventosMock[0])).toBe(true);
    expect(component.esMiNodo(eventosMock[1])).toBe(false);

    component.toggleSoloMiNodo(true);
    expect(component.eventosFiltrados()).toHaveLength(1);
    expect(component.eventosFiltrados()[0].nombreNodo).toBe('Kennedy Central');
  });

  it('debe ubicar en carriles paralelos lado a lado eventos simultaneos en vista Dia', () => {
    const fixture = TestBed.createComponent(CalendarioSimulacrosComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.abrirDia('2026-06-13');
    expect(component.vista()).toBe('DIA');
    expect(component.maxSimultaneosDiaActual()).toBe(2);

    const bloques = component.bloquesDia();
    expect(bloques).toHaveLength(2);
    expect(bloques[0].totalLanes).toBe(2);
    expect(bloques[0].widthPct).toBe(50);
    expect(bloques[0].leftPct).toBe(0);
    expect(bloques[1].leftPct).toBe(50);
  });

  it('debe soportar vistas Mes, Anio, Periodo y abrir modal de detalle sin acciones de escritura', () => {
    const fixture = TestBed.createComponent(CalendarioSimulacrosComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.abrirMes(2026, 5); // Junio 2026
    expect(component.vista()).toBe('MES');
    const celda13 = component.celdasMes().find((c) => c.fechaIso === '2026-06-13');
    expect(celda13?.maxSimultaneos).toBe(2);

    component.cambiarVista('ANIO');
    expect(component.mesesAnio()).toHaveLength(12);

    component.cambiarVista('PERIODO');
    expect(component.gruposPeriodo()).toHaveLength(1);
    expect(component.gruposPeriodo()[0].fechaIso).toBe('2026-06-13');

    component.abrirDetalleEvento(eventosMock[0]);
    fixture.detectChanges();
    expect(component.eventoSeleccionado()?.idAgendamiento).toBe(101);
    expect(component.coincidentesSeleccionado()).toHaveLength(1);
    expect(component.coincidentesSeleccionado()[0].nombreNodo).toBe('Nodo Suba');

    const textContent = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(textContent).toContain('Solo lectura');
    expect(textContent).not.toContain('Reprogramar');
  });

  it('debe soportar modo embebido con datos externos sin realizar peticiones HTTP adicionales', () => {
    const fixture = TestBed.createComponent(CalendarioSimulacrosComponent);
    fixture.componentRef.setInput('embedded', true);
    fixture.componentRef.setInput('hideNodeFilters', true);
    fixture.componentRef.setInput('externalCatalogos', catalogosMock);
    fixture.componentRef.setInput('externalEventos', [eventosMock[0]]);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(agendamientoServiceMock.obtenerCatalogosCalendario).not.toHaveBeenCalled();
    expect(agendamientoServiceMock.listarCalendario).not.toHaveBeenCalled();
    expect(component.eventosFiltrados()).toHaveLength(1);
    const header = (fixture.nativeElement as HTMLElement).querySelector('.cal-header');
    expect(header).toBeNull();
  });
});
