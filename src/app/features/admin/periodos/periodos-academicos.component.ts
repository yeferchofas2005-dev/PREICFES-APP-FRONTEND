import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { PeriodoAcademico } from '../../../core/models/periodo-academico.models';
import { AuthService } from '../../../core/services/auth.service';
import { PeriodoAcademicoService } from '../../../core/services/periodo-academico.service';

export type FiltroEstadoPeriodo = 'TODOS' | 'ACTIVOS' | 'CERRADOS';

function trimmedRequiredValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const val = control.value;
    if (val === null || val === undefined) {
      return { required: true };
    }
    return String(val).trim().length === 0 ? { required: true } : null;
  };
}

function rangoFechasValidoValidator(): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const inicio = group.get('fechaInicio')?.value;
    const fin = group.get('fechaFin')?.value;
    if (!inicio || !fin) {
      return null;
    }
    return String(inicio) < String(fin) ? null : { rangoFechasInvalido: true };
  };
}

@Component({
  selector: 'app-periodos-academicos',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './periodos-academicos.component.html',
  styleUrl: './periodos-academicos.component.css'
})
export class PeriodosAcademicosComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly periodoService = inject(PeriodoAcademicoService);
  private readonly subscriptions = new Subscription();

  user = this.authService.currentUser;
  userInitials = computed(() => {
    const u = this.user();
    if (!u) return 'AD';
    return `${u.nombres.charAt(0)}${u.apellidos.charAt(0)}`.toUpperCase();
  });

  periodos = signal<PeriodoAcademico[]>([]);
  cargando = signal(true);
  guardando = signal(false);
  procesandoEstadoId = signal<number | null>(null);

  modalAbierto = signal(false);
  periodoEditando = signal<PeriodoAcademico | null>(null);
  confirmacionCambio = signal<{ periodo: PeriodoAcademico; activar: boolean } | null>(null);

  filtroEstado = signal<FiltroEstadoPeriodo>('TODOS');
  busqueda = signal('');

  mensajeExito = signal('');
  mensajeError = signal('');

  periodoActivo = computed(() => this.periodos().find((p) => p.activo) ?? null);
  totalPeriodos = computed(() => this.periodos().length);

  periodosFiltrados = computed(() => {
    const estado = this.filtroEstado();
    const term = this.busqueda().trim().toLowerCase();

    return this.periodos().filter((p) => {
      if (estado === 'ACTIVOS' && !p.activo) return false;
      if (estado === 'CERRADOS' && p.activo) return false;
      if (!term) return true;
      return p.nombre.toLowerCase().includes(term);
    });
  });

  form = this.fb.group(
    {
      nombre: ['', [trimmedRequiredValidator(), Validators.maxLength(20)]],
      fechaInicio: ['', [Validators.required]],
      fechaFin: ['', [Validators.required]],
      activo: [false]
    },
    { validators: rangoFechasValidoValidator() }
  );

  ngOnInit(): void {
    this.cargarPeriodos();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  cargarPeriodos(): void {
    this.cargando.set(true);
    this.mensajeError.set('');

    const sub = this.periodoService.listarPeriodos().subscribe({
      next: (items) => {
        this.periodos.set(items);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.mensajeError.set(
          this.extraerMensajeError(err, 'No fue posible cargar los periodos académicos.')
        );
      }
    });
    this.subscriptions.add(sub);
  }

  abrirCrear(): void {
    this.mensajeError.set('');
    this.mensajeExito.set('');
    this.periodoEditando.set(null);
    this.form.reset({
      nombre: '',
      fechaInicio: '',
      fechaFin: '',
      activo: this.periodoActivo() === null
    });
    this.modalAbierto.set(true);
  }

  abrirEditar(periodo: PeriodoAcademico): void {
    this.mensajeError.set('');
    this.mensajeExito.set('');
    this.periodoEditando.set(periodo);
    this.form.reset({
      nombre: periodo.nombre,
      fechaInicio: periodo.fechaInicio,
      fechaFin: periodo.fechaFin,
      activo: periodo.activo
    });
    this.modalAbierto.set(true);
  }

  cerrarModal(): void {
    this.modalAbierto.set(false);
    this.periodoEditando.set(null);
  }

  guardarFormulario(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const nombre = String(this.form.controls.nombre.value ?? '').trim();
    const fechaInicio = String(this.form.controls.fechaInicio.value ?? '');
    const fechaFin = String(this.form.controls.fechaFin.value ?? '');
    const activo = Boolean(this.form.controls.activo.value);

    this.guardando.set(true);
    this.mensajeError.set('');
    this.mensajeExito.set('');

    const editando = this.periodoEditando();
    const obs$ = editando
      ? this.periodoService.actualizarPeriodo(editando.idPeriodo, {
          nombre,
          fechaInicio,
          fechaFin,
          activo
        })
      : this.periodoService.crearPeriodo({
          nombre,
          fechaInicio,
          fechaFin,
          activo
        });

    const sub = obs$.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.modalAbierto.set(false);
        this.periodoEditando.set(null);
        this.mensajeExito.set(
          editando
            ? `Periodo "${guardado.nombre}" actualizado correctamente.`
            : `Periodo "${guardado.nombre}" creado correctamente.`
        );
        this.cargarPeriodos();
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.mensajeError.set(
          this.extraerMensajeError(err, 'No fue posible guardar el periodo académico.')
        );
      }
    });
    this.subscriptions.add(sub);
  }

  solicitarCambioEstado(periodo: PeriodoAcademico): void {
    this.mensajeError.set('');
    this.mensajeExito.set('');
    const activar = !periodo.activo;
    this.confirmacionCambio.set({ periodo, activar });
  }

  cancelarCambioEstado(): void {
    this.confirmacionCambio.set(null);
  }

  confirmarCambioEstado(): void {
    const req = this.confirmacionCambio();
    if (!req) return;

    this.procesandoEstadoId.set(req.periodo.idPeriodo);
    const sub = this.periodoService
      .cambiarEstado(req.periodo.idPeriodo, req.activar)
      .subscribe({
        next: (actualizado) => {
          this.procesandoEstadoId.set(null);
          this.confirmacionCambio.set(null);
          this.mensajeExito.set(
            actualizado.activo
              ? `Periodo "${actualizado.nombre}" activado como periodo vigente.`
              : `Periodo "${actualizado.nombre}" cerrado correctamente.`
          );
          this.cargarPeriodos();
        },
        error: (err: HttpErrorResponse) => {
          this.procesandoEstadoId.set(null);
          this.confirmacionCambio.set(null);
          this.mensajeError.set(
            this.extraerMensajeError(err, 'No fue posible cambiar el estado del periodo.')
          );
        }
      });
    this.subscriptions.add(sub);
  }

  actualizarBusqueda(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.busqueda.set(target?.value ?? '');
  }

  duracionEnDias(periodo: PeriodoAcademico): number {
    const inicio = new Date(periodo.fechaInicio + 'T00:00:00');
    const fin = new Date(periodo.fechaFin + 'T00:00:00');
    const diff = fin.getTime() - inicio.getTime();
    return Math.max(0, Math.round(diff / (1000 * 60 * 60 * 24)));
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
