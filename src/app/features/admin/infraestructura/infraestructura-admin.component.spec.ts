import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { InfraestructuraAdminComponent } from './infraestructura-admin.component';
import { InfraestructuraService } from '../../../core/services/infraestructura.service';
import { AuthService } from '../../../core/services/auth.service';
import {
  CoordinadorResumen,
  LocalidadItem,
  NodoGestion
} from '../../../core/models/infraestructura.models';

describe('InfraestructuraAdminComponent', () => {
  const localidadesMock: LocalidadItem[] = [
    { idLocalidad: 1, nombre: 'KENNEDY', totalNodos: 1 }
  ];

  const coordMock: CoordinadorResumen = {
    idUsuario: 2,
    nombres: 'Carlos',
    apellidos: 'Directivo',
    correo: 'directivo@preicfes.com',
    activo: true,
    idNodoActual: 1,
    nombreNodoActual: 'Kennedy Central'
  };

  const nodoMock: NodoGestion = {
    idNodo: 1,
    idLocalidad: 1,
    nombreLocalidad: 'KENNEDY',
    nombre: 'Kennedy Central',
    descripcion: 'Sede principal',
    activo: true,
    totalSalones: 2,
    salonesActivos: 2,
    coordinadores: [coordMock]
  };

  let infraServiceMock: {
    listarLocalidades: ReturnType<typeof vi.fn>;
    listarNodos: ReturnType<typeof vi.fn>;
    listarCoordinadores: ReturnType<typeof vi.fn>;
    crearLocalidad: ReturnType<typeof vi.fn>;
    actualizarLocalidad: ReturnType<typeof vi.fn>;
    crearNodo: ReturnType<typeof vi.fn>;
    actualizarNodo: ReturnType<typeof vi.fn>;
    cambiarEstadoNodo: ReturnType<typeof vi.fn>;
    asignarCoordinadores: ReturnType<typeof vi.fn>;
    listarSalonesDeNodo: ReturnType<typeof vi.fn>;
    crearSalonEnNodo: ReturnType<typeof vi.fn>;
    actualizarSalonDeNodo: ReturnType<typeof vi.fn>;
    cambiarEstadoSalonDeNodo: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    infraServiceMock = {
      listarLocalidades: vi.fn().mockReturnValue(of(localidadesMock)),
      listarNodos: vi.fn().mockReturnValue(of([nodoMock])),
      listarCoordinadores: vi.fn().mockReturnValue(of([coordMock])),
      crearLocalidad: vi.fn(),
      actualizarLocalidad: vi.fn(),
      crearNodo: vi.fn(),
      actualizarNodo: vi.fn(),
      cambiarEstadoNodo: vi.fn(),
      asignarCoordinadores: vi.fn().mockReturnValue(of(nodoMock)),
      listarSalonesDeNodo: vi.fn().mockReturnValue(of([])),
      crearSalonEnNodo: vi.fn(),
      actualizarSalonDeNodo: vi.fn(),
      cambiarEstadoSalonDeNodo: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [InfraestructuraAdminComponent],
      providers: [
        provideRouter([]),
        { provide: InfraestructuraService, useValue: infraServiceMock },
        { provide: AuthService, useValue: { logout: vi.fn(), currentUser: () => null } }
      ]
    }).compileComponents();
  });

  it('debe cargar localidades, nodos y coordinadores al inicializar', () => {
    const fixture = TestBed.createComponent(InfraestructuraAdminComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.cargando()).toBe(false);
    expect(component.localidades()).toHaveLength(1);
    expect(component.nodos()).toHaveLength(1);
    expect(component.totalSalonesSistema()).toBe(2);
  });

  it('debe asignar coordinadores a un nodo y consultar sus salones', () => {
    const fixture = TestBed.createComponent(InfraestructuraAdminComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component.abrirAsignarCoordinadores(nodoMock);
    expect(component.coordsSeleccionados()).toEqual([2]);

    component.guardarCoordinadoresNodo();
    expect(infraServiceMock.asignarCoordinadores).toHaveBeenCalledWith(1, [2]);

    component.abrirSalonesNodo(nodoMock);
    expect(infraServiceMock.listarSalonesDeNodo).toHaveBeenCalledWith(1);
  });
});
