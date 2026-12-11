import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { SalonesCoordinadorComponent } from './salones-coordinador.component';
import { InfraestructuraService } from '../../../core/services/infraestructura.service';
import { AuthService } from '../../../core/services/auth.service';
import { MiNodoSalones, SalonItem } from '../../../core/models/infraestructura.models';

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

  let infraServiceMock: {
    obtenerMiNodoConSalones: ReturnType<typeof vi.fn>;
    crearSalonEnMiNodo: ReturnType<typeof vi.fn>;
    actualizarSalonEnMiNodo: ReturnType<typeof vi.fn>;
    cambiarEstadoSalonEnMiNodo: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    infraServiceMock = {
      obtenerMiNodoConSalones: vi.fn().mockReturnValue(of(miNodoMock)),
      crearSalonEnMiNodo: vi.fn().mockReturnValue(
        of({ ...salonMock, idSalon: 2, nombre: 'Salón 102', capacidad: 28 })
      ),
      actualizarSalonEnMiNodo: vi.fn(),
      cambiarEstadoSalonEnMiNodo: vi.fn().mockReturnValue(of({ ...salonMock, activo: false }))
    };

    await TestBed.configureTestingModule({
      imports: [SalonesCoordinadorComponent],
      providers: [
        provideRouter([]),
        { provide: InfraestructuraService, useValue: infraServiceMock },
        { provide: AuthService, useValue: { logout: vi.fn(), currentUser: () => null } }
      ]
    }).compileComponents();
  });

  it('debe cargar el nodo del coordinador y sus salones calculando capacidad total', () => {
    const fixture = TestBed.createComponent(SalonesCoordinadorComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.cargando()).toBe(false);
    expect(component.miNodo()?.nombre).toBe('Kennedy Central');
    expect(component.totalActivos()).toBe(1);
    expect(component.capacidadTotalActiva()).toBe(35);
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
});
