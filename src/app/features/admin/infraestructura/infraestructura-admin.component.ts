import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription, forkJoin } from 'rxjs';
import {
  CoordinadorResumen,
  LocalidadItem,
  NodoGestion,
  SalonItem
} from '../../../core/models/infraestructura.models';
import { AuthService } from '../../../core/services/auth.service';
import { InfraestructuraService } from '../../../core/services/infraestructura.service';

@Component({
  selector: 'app-infraestructura-admin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './infraestructura-admin.component.html',
  styleUrl: './infraestructura-admin.component.css'
})
export class InfraestructuraAdminComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly infraService = inject(InfraestructuraService);
  private readonly subscriptions = new Subscription();

  user = this.authService.currentUser;
  userInitials = computed(() => {
    const u = this.user();
    if (!u) return 'AD';
    return `${u.nombres.charAt(0)}${u.apellidos.charAt(0)}`.toUpperCase();
  });

  tabActiva = signal<'NODOS' | 'LOCALIDADES'>('NODOS');
  localidades = signal<LocalidadItem[]>([]);
  nodos = signal<NodoGestion[]>([]);
  coordinadoresDisponibles = signal<CoordinadorResumen[]>([]);

  cargando = signal(true);
  guardando = signal(false);
  procesandoEstadoId = signal<number | null>(null);

  filtroBusqueda = signal('');
  filtroLocalidadId = signal<number | null>(null);
  filtroEstadoNodo = signal<'TODOS' | 'ACTIVOS' | 'INACTIVOS'>('ACTIVOS');

  mensajeExito = signal('');
  mensajeError = signal('');
  modalError = signal('');

  // Modales Admin
  modalLocalidadAbierto = signal(false);
  editandoLocalidad = signal<LocalidadItem | null>(null);

  modalNodoAbierto = signal(false);
  editandoNodo = signal<NodoGestion | null>(null);

  modalCoordsAbierto = signal(false);
  nodoCoordinadoresObjetivo = signal<NodoGestion | null>(null);
  coordsSeleccionados = signal<number[]>([]);

  modalSalonesAbierto = signal(false);
  nodoSalonesObjetivo = signal<NodoGestion | null>(null);
  salonesDelNodo = signal<SalonItem[]>([]);
  cargandoSalones = signal(false);
  editandoSalon = signal<SalonItem | null>(null);

  nodosFiltrados = computed(() => {
    const q = this.filtroBusqueda().trim().toLowerCase();
    const idLoc = this.filtroLocalidadId();
    const est = this.filtroEstadoNodo();

    return this.nodos().filter((n) => {
      if (est === 'ACTIVOS' && !n.activo) return false;
      if (est === 'INACTIVOS' && n.activo) return false;
      if (idLoc != null && n.idLocalidad !== idLoc) return false;
      if (q) {
        const texto = `${n.nombre} ${n.nombreLocalidad} ${n.descripcion ?? ''}`.toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  });

  totalNodosActivos = computed(() => this.nodos().filter((n) => n.activo).length);
  totalSalonesSistema = computed(() =>
    this.nodos().reduce((acc, n) => acc + (n.totalSalones ?? 0), 0)
  );

  localidadForm = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]]
  });

  nodoForm = this.fb.group({
    idLocalidad: [null as number | null, [Validators.required]],
    nombre: ['', [Validators.required, Validators.maxLength(150)]],
    descripcion: ['', [Validators.maxLength(2000)]],
    activo: [true]
  });

  salonForm = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    capacidad: [30, [Validators.required, Validators.min(1), Validators.max(500)]],
    activo: [true]
  });

  ngOnInit(): void {
    this.cargarTodo();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  cargarTodo(): void {
    this.cargando.set(true);
    this.mensajeError.set('');

    const sub = forkJoin({
      localidades: this.infraService.listarLocalidades(),
      nodos: this.infraService.listarNodos(),
      coordinadores: this.infraService.listarCoordinadores()
    }).subscribe({
      next: ({ localidades, nodos, coordinadores }) => {
        this.localidades.set(localidades);
        this.nodos.set(nodos);
        this.coordinadoresDisponibles.set(coordinadores);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.mensajeError.set(
          this.extraerMensajeError(err, 'No fue posible cargar las localidades y nodos.')
        );
      }
    });
    this.subscriptions.add(sub);
  }

  // ===== Localidades =====

  abrirCrearLocalidad(): void {
    this.modalError.set('');
    this.editandoLocalidad.set(null);
    this.localidadForm.reset({ nombre: '' });
    this.modalLocalidadAbierto.set(true);
  }

  abrirEditarLocalidad(loc: LocalidadItem): void {
    this.modalError.set('');
    this.editandoLocalidad.set(loc);
    this.localidadForm.reset({ nombre: loc.nombre });
    this.modalLocalidadAbierto.set(true);
  }

  guardarLocalidad(): void {
    if (this.localidadForm.invalid) {
      this.localidadForm.markAllAsTouched();
      return;
    }
    const nombre = String(this.localidadForm.getRawValue().nombre ?? '').trim();
    const editando = this.editandoLocalidad();

    this.guardando.set(true);
    this.modalError.set('');

    const req$ = editando
      ? this.infraService.actualizarLocalidad(editando.idLocalidad, { nombre })
      : this.infraService.crearLocalidad({ nombre });

    const sub = req$.subscribe({
      next: (guardada) => {
        this.guardando.set(false);
        this.modalLocalidadAbierto.set(false);
        this.mensajeExito.set(
          editando
            ? `Localidad "${guardada.nombre}" actualizada.`
            : `Localidad "${guardada.nombre}" creada.`
        );
        this.cargarTodo();
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.modalError.set(
          this.extraerMensajeError(err, 'No fue posible guardar la localidad.')
        );
      }
    });
    this.subscriptions.add(sub);
  }

  // ===== Nodos =====

  abrirCrearNodo(): void {
    this.modalError.set('');
    this.editandoNodo.set(null);
    const primeraLoc = this.localidades()[0]?.idLocalidad ?? null;
    this.nodoForm.reset({
      idLocalidad: primeraLoc,
      nombre: '',
      descripcion: '',
      activo: true
    });
    this.modalNodoAbierto.set(true);
  }

  abrirEditarNodo(nodo: NodoGestion): void {
    this.modalError.set('');
    this.editandoNodo.set(nodo);
    this.nodoForm.reset({
      idLocalidad: nodo.idLocalidad,
      nombre: nodo.nombre,
      descripcion: nodo.descripcion ?? '',
      activo: nodo.activo
    });
    this.modalNodoAbierto.set(true);
  }

  guardarNodo(): void {
    if (this.nodoForm.invalid) {
      this.nodoForm.markAllAsTouched();
      return;
    }
    const raw = this.nodoForm.getRawValue();
    const payload = {
      idLocalidad: Number(raw.idLocalidad),
      nombre: String(raw.nombre ?? '').trim(),
      descripcion: raw.descripcion?.trim() || null,
      activo: Boolean(raw.activo)
    };
    const editando = this.editandoNodo();

    this.guardando.set(true);
    this.modalError.set('');

    const req$ = editando
      ? this.infraService.actualizarNodo(editando.idNodo, payload)
      : this.infraService.crearNodo(payload);

    const sub = req$.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.modalNodoAbierto.set(false);
        this.mensajeExito.set(
          editando ? `Nodo "${guardado.nombre}" actualizado.` : `Nodo "${guardado.nombre}" creado.`
        );
        this.cargarTodo();
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.modalError.set(this.extraerMensajeError(err, 'No fue posible guardar el nodo.'));
      }
    });
    this.subscriptions.add(sub);
  }

  cambiarEstadoNodo(nodo: NodoGestion): void {
    this.procesandoEstadoId.set(nodo.idNodo);
    this.mensajeError.set('');
    this.mensajeExito.set('');

    const sub = this.infraService.cambiarEstadoNodo(nodo.idNodo, !nodo.activo).subscribe({
      next: (actualizado) => {
        this.procesandoEstadoId.set(null);
        this.mensajeExito.set(
          `Nodo "${actualizado.nombre}" ${actualizado.activo ? 'activado' : 'inactivado'}.`
        );
        this.cargarTodo();
      },
      error: (err: HttpErrorResponse) => {
        this.procesandoEstadoId.set(null);
        this.mensajeError.set(
          this.extraerMensajeError(err, 'No fue posible cambiar el estado del nodo.')
        );
      }
    });
    this.subscriptions.add(sub);
  }

  // ===== Asignación de Coordinadores =====

  abrirAsignarCoordinadores(nodo: NodoGestion): void {
    this.modalError.set('');
    this.nodoCoordinadoresObjetivo.set(nodo);
    this.coordsSeleccionados.set(nodo.coordinadores.map((c) => c.idUsuario));
    this.modalCoordsAbierto.set(true);
  }

  toggleCoordinador(idUsuario: number): void {
    this.coordsSeleccionados.update((ids) =>
      ids.includes(idUsuario) ? ids.filter((id) => id !== idUsuario) : [...ids, idUsuario]
    );
  }

  estaCoordinadorSeleccionado(idUsuario: number): boolean {
    return this.coordsSeleccionados().includes(idUsuario);
  }

  guardarCoordinadoresNodo(): void {
    const nodo = this.nodoCoordinadoresObjetivo();
    if (!nodo) return;

    this.guardando.set(true);
    this.modalError.set('');

    const sub = this.infraService
      .asignarCoordinadores(nodo.idNodo, this.coordsSeleccionados())
      .subscribe({
        next: (actualizado) => {
          this.guardando.set(false);
          this.modalCoordsAbierto.set(false);
          this.mensajeExito.set(
            `Coordinadores actualizados para "${actualizado.nombre}".`
          );
          this.cargarTodo();
        },
        error: (err: HttpErrorResponse) => {
          this.guardando.set(false);
          this.modalError.set(
            this.extraerMensajeError(err, 'No fue posible asignar los coordinadores.')
          );
        }
      });
    this.subscriptions.add(sub);
  }

  // ===== Gestión de Salones del Nodo desde Admin =====

  abrirSalonesNodo(nodo: NodoGestion): void {
    this.modalError.set('');
    this.nodoSalonesObjetivo.set(nodo);
    this.editandoSalon.set(null);
    this.salonForm.reset({ nombre: '', capacidad: 30, activo: true });
    this.modalSalonesAbierto.set(true);
    this.cargarSalonesDeNodo(nodo.idNodo);
  }

  cargarSalonesDeNodo(idNodo: number): void {
    this.cargandoSalones.set(true);
    const sub = this.infraService.listarSalonesDeNodo(idNodo).subscribe({
      next: (salones) => {
        this.salonesDelNodo.set(salones);
        this.cargandoSalones.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargandoSalones.set(false);
        this.modalError.set(
          this.extraerMensajeError(err, 'No fue posible cargar los salones del nodo.')
        );
      }
    });
    this.subscriptions.add(sub);
  }

  prepararEditarSalon(salon: SalonItem): void {
    this.editandoSalon.set(salon);
    this.salonForm.reset({
      nombre: salon.nombre,
      capacidad: salon.capacidad,
      activo: salon.activo
    });
  }

  cancelarEdicionSalon(): void {
    this.editandoSalon.set(null);
    this.salonForm.reset({ nombre: '', capacidad: 30, activo: true });
  }

  guardarSalonEnNodo(): void {
    const nodo = this.nodoSalonesObjetivo();
    if (!nodo || this.salonForm.invalid) {
      this.salonForm.markAllAsTouched();
      return;
    }
    const raw = this.salonForm.getRawValue();
    const payload = {
      nombre: String(raw.nombre ?? '').trim(),
      capacidad: Number(raw.capacidad),
      activo: Boolean(raw.activo)
    };
    const editando = this.editandoSalon();

    this.guardando.set(true);
    this.modalError.set('');

    const req$ = editando
      ? this.infraService.actualizarSalonDeNodo(nodo.idNodo, editando.idSalon, payload)
      : this.infraService.crearSalonEnNodo(nodo.idNodo, payload);

    const sub = req$.subscribe({
      next: () => {
        this.guardando.set(false);
        this.cancelarEdicionSalon();
        this.cargarSalonesDeNodo(nodo.idNodo);
        this.cargarTodo();
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.modalError.set(this.extraerMensajeError(err, 'No fue posible guardar el salón.'));
      }
    });
    this.subscriptions.add(sub);
  }

  cambiarEstadoSalonEnNodo(salon: SalonItem): void {
    const nodo = this.nodoSalonesObjetivo();
    if (!nodo) return;

    const sub = this.infraService
      .cambiarEstadoSalonDeNodo(nodo.idNodo, salon.idSalon, !salon.activo)
      .subscribe({
        next: () => {
          this.cargarSalonesDeNodo(nodo.idNodo);
          this.cargarTodo();
        },
        error: (err: HttpErrorResponse) => {
          this.modalError.set(
            this.extraerMensajeError(err, 'No fue posible cambiar el estado del salón.')
          );
        }
      });
    this.subscriptions.add(sub);
  }

  onFiltroBusqueda(event: Event): void {
    this.filtroBusqueda.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  onFiltroLocalidad(event: Event): void {
    const val = (event.target as HTMLSelectElement | null)?.value ?? '';
    this.filtroLocalidadId.set(val ? Number(val) : null);
  }

  onFiltroEstado(event: Event): void {
    const val = ((event.target as HTMLSelectElement | null)?.value ?? 'ACTIVOS') as
      | 'TODOS'
      | 'ACTIVOS'
      | 'INACTIVOS';
    this.filtroEstadoNodo.set(val);
  }

  volverAlPanel(): void {
    this.router.navigate(['/admin']);
  }

  cerrarSesion(): void {
    this.authService.logout();
    this.router.navigate(['/auth/login']);
  }

  private extraerMensajeError(err: HttpErrorResponse, fallback: string): string {
    const apiMessage = err.error?.message;
    if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
      return apiMessage;
    }
    return fallback;
  }
}
