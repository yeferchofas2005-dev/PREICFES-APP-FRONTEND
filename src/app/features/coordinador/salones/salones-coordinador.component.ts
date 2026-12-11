import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { NodoGestion, SalonItem } from '../../../core/models/infraestructura.models';
import { AuthService } from '../../../core/services/auth.service';
import { InfraestructuraService } from '../../../core/services/infraestructura.service';

@Component({
  selector: 'app-salones-coordinador',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './salones-coordinador.component.html',
  styleUrl: './salones-coordinador.component.css'
})
export class SalonesCoordinadorComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly infraService = inject(InfraestructuraService);
  private readonly subscriptions = new Subscription();

  user = this.authService.currentUser;
  userInitials = computed(() => {
    const u = this.user();
    if (!u) return 'CO';
    return `${u.nombres.charAt(0)}${u.apellidos.charAt(0)}`.toUpperCase();
  });

  miNodo = signal<NodoGestion | null>(null);
  salones = signal<SalonItem[]>([]);

  cargando = signal(true);
  guardando = signal(false);
  procesandoEstadoId = signal<number | null>(null);

  filtroBusqueda = signal('');
  filtroEstado = signal<'TODOS' | 'ACTIVOS' | 'INACTIVOS'>('ACTIVOS');

  modalAbierto = signal(false);
  editandoSalon = signal<SalonItem | null>(null);

  mensajeExito = signal('');
  mensajeError = signal('');
  modalError = signal('');

  salonesFiltrados = computed(() => {
    const q = this.filtroBusqueda().trim().toLowerCase();
    const est = this.filtroEstado();

    return this.salones().filter((s) => {
      if (est === 'ACTIVOS' && !s.activo) return false;
      if (est === 'INACTIVOS' && s.activo) return false;
      if (q && !s.nombre.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  totalActivos = computed(() => this.salones().filter((s) => s.activo).length);
  capacidadTotalActiva = computed(() =>
    this.salones()
      .filter((s) => s.activo)
      .reduce((acc, s) => acc + s.capacidad, 0)
  );

  form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    capacidad: [30, [Validators.required, Validators.min(1), Validators.max(500)]],
    activo: [true]
  });

  ngOnInit(): void {
    this.cargarDatos();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  cargarDatos(): void {
    this.cargando.set(true);
    this.mensajeError.set('');

    const sub = this.infraService.obtenerMiNodoConSalones().subscribe({
      next: (res) => {
        this.miNodo.set(res.nodo);
        this.salones.set(res.salones);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.mensajeError.set(
          this.extraerMensajeError(err, 'No fue posible cargar los salones de tu nodo.')
        );
      }
    });
    this.subscriptions.add(sub);
  }

  abrirCrear(): void {
    this.modalError.set('');
    this.editandoSalon.set(null);
    this.form.reset({ nombre: '', capacidad: 30, activo: true });
    this.modalAbierto.set(true);
  }

  abrirEditar(salon: SalonItem): void {
    this.modalError.set('');
    this.editandoSalon.set(salon);
    this.form.reset({
      nombre: salon.nombre,
      capacidad: salon.capacidad,
      activo: salon.activo
    });
    this.modalAbierto.set(true);
  }

  cerrarModal(): void {
    this.modalAbierto.set(false);
    this.editandoSalon.set(null);
    this.modalError.set('');
  }

  guardarSalon(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    const payload = {
      nombre: String(raw.nombre ?? '').trim(),
      capacidad: Number(raw.capacidad),
      activo: Boolean(raw.activo)
    };
    const editando = this.editandoSalon();

    this.guardando.set(true);
    this.modalError.set('');

    const req$ = editando
      ? this.infraService.actualizarSalonEnMiNodo(editando.idSalon, payload)
      : this.infraService.crearSalonEnMiNodo(payload);

    const sub = req$.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.cerrarModal();
        this.mensajeExito.set(
          editando ? `Salón "${guardado.nombre}" actualizado.` : `Salón "${guardado.nombre}" creado.`
        );
        this.cargarDatos();
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.modalError.set(this.extraerMensajeError(err, 'No fue posible guardar el salón.'));
      }
    });
    this.subscriptions.add(sub);
  }

  cambiarEstado(salon: SalonItem): void {
    this.procesandoEstadoId.set(salon.idSalon);
    this.mensajeError.set('');
    this.mensajeExito.set('');

    const sub = this.infraService.cambiarEstadoSalonEnMiNodo(salon.idSalon, !salon.activo).subscribe({
      next: (actualizado) => {
        this.procesandoEstadoId.set(null);
        this.mensajeExito.set(
          `Salón "${actualizado.nombre}" ${actualizado.activo ? 'activado' : 'inactivado'}.`
        );
        this.cargarDatos();
      },
      error: (err: HttpErrorResponse) => {
        this.procesandoEstadoId.set(null);
        this.mensajeError.set(
          this.extraerMensajeError(err, 'No fue posible cambiar el estado del salón.')
        );
      }
    });
    this.subscriptions.add(sub);
  }

  onBusqueda(event: Event): void {
    this.filtroBusqueda.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  onFiltroEstado(event: Event): void {
    const val = ((event.target as HTMLSelectElement | null)?.value ?? 'ACTIVOS') as
      | 'TODOS'
      | 'ACTIVOS'
      | 'INACTIVOS';
    this.filtroEstado.set(val);
  }

  volverAlPanel(): void {
    this.router.navigate(['/coordinador']);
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
