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
import {
  AgendamientoCatalogos,
  AgendamientoItem,
  CalendarioCatalogos,
  DisponibilidadFecha,
  EstadoAgendamiento,
  SimulacroResumen
} from '../../../core/models/agendamiento.models';
import { AgendamientoService } from '../../../core/services/agendamiento.service';
import { AuthService } from '../../../core/services/auth.service';
import { CalendarioSimulacrosComponent } from '../../calendario/calendario-simulacros.component';

function rangoHorarioValidoValidator(): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const inicio = group.get('horaInicio')?.value;
    const fin = group.get('horaFin')?.value;
    if (!inicio || !fin) return null;
    return String(inicio) < String(fin) ? null : { rangoHorarioInvalido: true };
  };
}

@Component({
  selector: 'app-agendamiento-simulacros',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CalendarioSimulacrosComponent],
  templateUrl: './agendamiento-simulacros.component.html',
  styleUrl: './agendamiento-simulacros.component.css'
})
export class AgendamientoSimulacrosComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly agendamientoService = inject(AgendamientoService);
  private readonly subscriptions = new Subscription();

  user = this.authService.currentUser;
  userInitials = computed(() => {
    const u = this.user();
    if (!u) return 'AD';
    return `${u.nombres.charAt(0)}${u.apellidos.charAt(0)}`.toUpperCase();
  });

  catalogos = signal<AgendamientoCatalogos | null>(null);
  agendamientos = signal<AgendamientoItem[]>([]);
  disponibilidad = signal<DisponibilidadFecha | null>(null);

  cargando = signal(true);
  cargandoDisponibilidad = signal(false);
  guardando = signal(false);
  guardandoSimulacro = signal(false);
  procesandoCancelacionId = signal<number | null>(null);

  modalAbierto = signal(false);
  modalSimulacroAbierto = signal(false);
  editandoItem = signal<AgendamientoItem | null>(null);
  editandoSimulacro = signal<SimulacroResumen | null>(null);
  confirmacionCancelar = signal<AgendamientoItem | null>(null);

  nodosSeleccionados = signal<number[]>([]);
  filtroEstado = signal<EstadoAgendamiento | 'TODOS'>('PROGRAMADO');
  filtroNodoId = signal<number | null>(null);
  filtroSimulacroId = signal<number | null>(null);
  filtroFechaDesde = signal('');
  filtroFechaHasta = signal('');
  vistaAgenda = signal<'CALENDARIO' | 'LISTA'>('CALENDARIO');

  mensajeExito = signal('');
  mensajeError = signal('');
  modalError = signal('');

  maxNodosDia = computed(() => this.catalogos()?.maxNodosConcurrentesDia ?? 2);
  duracionDefault = computed(() => this.catalogos()?.duracionSimulacroMinutos ?? 240);
  periodoActivo = computed(() => this.catalogos()?.periodoActivo ?? null);
  simulacros = computed(() => this.catalogos()?.simulacros ?? []);
  nodos = computed(() => this.catalogos()?.nodos ?? []);

  calendarioCatalogosAdmin = computed<CalendarioCatalogos | null>(() => {
    const cats = this.catalogos();
    if (!cats) return null;
    return {
      ...cats,
      periodos: cats.periodoActivo ? [cats.periodoActivo] : []
    };
  });

  totalProgramados = computed(
    () => this.agendamientos().filter((a) => a.estado === 'PROGRAMADO').length
  );

  excedeCuposEnVista = computed(() => {
    if (this.editandoItem()) return false;
    const disp = this.disponibilidad();
    const sel = this.nodosSeleccionados();
    if (!disp || sel.length === 0) return false;
    const ocupadosIds = new Set(disp.nodosOcupados.map((n) => n.idNodo));
    const union = new Set([...ocupadosIds, ...sel]);
    return union.size > disp.maxNodosConcurrentesDia;
  });

  nodosOcupadosNombres = computed(() => {
    const disp = this.disponibilidad();
    if (!disp || disp.nodosOcupados.length === 0) return '';
    return disp.nodosOcupados.map((n) => n.nombre).join(', ');
  });

  form = this.fb.group(
    {
      idSimulacro: [null as number | null, [Validators.required]],
      fechaProgramada: ['', [Validators.required]],
      horaInicio: ['07:00', [Validators.required]],
      horaFin: ['11:00', [Validators.required]],
      observacion: ['', [Validators.maxLength(500)]]
    },
    { validators: rangoHorarioValidoValidator() }
  );

  simulacroForm = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(200)]],
    descripcion: ['', [Validators.maxLength(1000)]],
    personalizarDuracion: [false],
    tiempoLimiteMinutos: [{ value: 240 as number | null, disabled: true }]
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

    const subCat = this.agendamientoService.obtenerCatalogos().subscribe({
      next: (cats) => {
        this.catalogos.set(cats);
        this.simulacroForm.controls.tiempoLimiteMinutos.setValue(cats.duracionSimulacroMinutos);
        this.cargarAgendamientos();
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.mensajeError.set(
          this.extraerMensajeError(err, 'No fue posible cargar los catálogos de agendamiento.')
        );
      }
    });
    this.subscriptions.add(subCat);
  }

  cargarAgendamientos(): void {
    this.cargando.set(true);
    const estadoSeleccionado = this.filtroEstado();
    const estado: EstadoAgendamiento | null =
      estadoSeleccionado === 'TODOS' ? null : estadoSeleccionado;

    const sub = this.agendamientoService
      .listarAgendamientos({
        fechaDesde: this.filtroFechaDesde() || null,
        fechaHasta: this.filtroFechaHasta() || null,
        idNodo: this.filtroNodoId(),
        idSimulacro: this.filtroSimulacroId(),
        estado
      })
      .subscribe({
        next: (items) => {
          this.agendamientos.set(items);
          this.cargando.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.cargando.set(false);
          this.mensajeError.set(
            this.extraerMensajeError(err, 'No fue posible cargar la agenda de simulacros.')
          );
        }
      });
    this.subscriptions.add(sub);
  }

  abrirCrear(): void {
    this.modalError.set('');
    this.mensajeError.set('');
    this.mensajeExito.set('');
    this.editandoItem.set(null);
    this.nodosSeleccionados.set([]);
    this.disponibilidad.set(null);

    const primerSimulacro = this.simulacros()[0] ?? null;
    const horaInicio = '07:00';
    const duracion = primerSimulacro?.tiempoLimiteMinutos ?? this.duracionDefault();
    const horaFin = this.sumarMinutos(horaInicio, duracion);

    this.form.reset({
      idSimulacro: primerSimulacro?.idSimulacro ?? null,
      fechaProgramada: '',
      horaInicio,
      horaFin,
      observacion: ''
    });
    this.form.controls.idSimulacro.enable();
    this.modalAbierto.set(true);
  }

  abrirEditar(item: AgendamientoItem): void {
    this.modalError.set('');
    this.mensajeError.set('');
    this.mensajeExito.set('');
    this.editandoItem.set(item);
    this.nodosSeleccionados.set([item.idNodo]);

    this.form.reset({
      idSimulacro: item.idSimulacro,
      fechaProgramada: item.fechaProgramada,
      horaInicio: item.horaInicio.slice(0, 5),
      horaFin: item.horaFin.slice(0, 5),
      observacion: item.observacion ?? ''
    });
    this.form.controls.idSimulacro.disable();
    this.modalAbierto.set(true);
    this.consultarDisponibilidad(item.fechaProgramada);
  }

  cerrarModal(): void {
    this.modalAbierto.set(false);
    this.editandoItem.set(null);
    this.modalError.set('');
  }

  onFechaModalChange(event: Event): void {
    const fecha = (event.target as HTMLInputElement | null)?.value ?? '';
    if (fecha) {
      this.consultarDisponibilidad(fecha);
    } else {
      this.disponibilidad.set(null);
    }
  }

  onSimulacroOHoraInicioChange(): void {
    const horaInicio = this.form.controls.horaInicio.value;
    if (!horaInicio) return;

    const idSimulacro = this.form.controls.idSimulacro.value;
    const sim = this.simulacros().find((s) => s.idSimulacro === Number(idSimulacro));
    const duracion = sim?.tiempoLimiteMinutos ?? this.duracionDefault();
    const nuevaHoraFin = this.sumarMinutos(horaInicio, duracion);
    if (nuevaHoraFin) {
      this.form.controls.horaFin.setValue(nuevaHoraFin);
      this.form.updateValueAndValidity();
    }
  }

  toggleNodo(idNodo: number): void {
    if (this.editandoItem()) {
      this.nodosSeleccionados.set([idNodo]);
      return;
    }
    this.nodosSeleccionados.update((lista) =>
      lista.includes(idNodo) ? lista.filter((id) => id !== idNodo) : [...lista, idNodo]
    );
  }

  esNodoSeleccionado(idNodo: number): boolean {
    return this.nodosSeleccionados().includes(idNodo);
  }

  esNodoOcupadoEnFecha(idNodo: number): boolean {
    const disp = this.disponibilidad();
    return disp ? disp.nodosOcupados.some((n) => n.idNodo === idNodo) : false;
  }

  consultarDisponibilidad(fecha: string): void {
    this.cargandoDisponibilidad.set(true);
    const sub = this.agendamientoService.consultarDisponibilidad(fecha).subscribe({
      next: (disp) => {
        this.disponibilidad.set(disp);
        this.cargandoDisponibilidad.set(false);
      },
      error: () => {
        this.disponibilidad.set(null);
        this.cargandoDisponibilidad.set(false);
      }
    });
    this.subscriptions.add(sub);
  }

  guardarAgendamiento(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const nodosIds = this.nodosSeleccionados();
    if (nodosIds.length === 0) {
      this.modalError.set('Debes seleccionar al menos un nodo.');
      return;
    }

    const raw = this.form.getRawValue();
    this.guardando.set(true);
    this.modalError.set('');

    const editando = this.editandoItem();
    if (editando) {
      const sub = this.agendamientoService
        .actualizar(editando.idAgendamiento, {
          idNodo: nodosIds[0],
          fechaProgramada: String(raw.fechaProgramada),
          horaInicio: String(raw.horaInicio),
          horaFin: String(raw.horaFin),
          observacion: raw.observacion?.trim() || null
        })
        .subscribe({
          next: (actualizado) => {
            this.guardando.set(false);
            this.cerrarModal();
            this.mensajeExito.set(
              `Agendamiento de "${actualizado.nombreNodo}" actualizado para el ${actualizado.fechaProgramada}.`
            );
            this.cargarAgendamientos();
          },
          error: (err: HttpErrorResponse) => {
            this.guardando.set(false);
            this.modalError.set(
              this.extraerMensajeError(err, 'No fue posible actualizar el agendamiento.')
            );
          }
        });
      this.subscriptions.add(sub);
      return;
    }

    const sub = this.agendamientoService
      .agendar({
        idSimulacro: Number(raw.idSimulacro),
        fechaProgramada: String(raw.fechaProgramada),
        horaInicio: String(raw.horaInicio),
        horaFin: raw.horaFin ? String(raw.horaFin) : null,
        idsNodos: nodosIds,
        observacion: raw.observacion?.trim() || null
      })
      .subscribe({
        next: (creados) => {
          this.guardando.set(false);
          this.cerrarModal();
          this.mensajeExito.set(
            `Simulacro agendado correctamente para ${creados.length} nodo(s).`
          );
          this.cargarAgendamientos();
        },
        error: (err: HttpErrorResponse) => {
          this.guardando.set(false);
          this.modalError.set(
            this.extraerMensajeError(err, 'No fue posible agendar el simulacro.')
          );
        }
      });
    this.subscriptions.add(sub);
  }

  solicitarCancelar(item: AgendamientoItem): void {
    this.mensajeError.set('');
    this.mensajeExito.set('');
    this.confirmacionCancelar.set(item);
  }

  confirmarCancelacion(): void {
    const item = this.confirmacionCancelar();
    if (!item) return;

    this.procesandoCancelacionId.set(item.idAgendamiento);
    const sub = this.agendamientoService.cancelar(item.idAgendamiento).subscribe({
      next: (cancelado) => {
        this.procesandoCancelacionId.set(null);
        this.confirmacionCancelar.set(null);
        this.mensajeExito.set(
          `Agendamiento de "${cancelado.nombreNodo}" cancelado; el cupo de esa fecha quedó liberado.`
        );
        this.cargarAgendamientos();
      },
      error: (err: HttpErrorResponse) => {
        this.procesandoCancelacionId.set(null);
        this.confirmacionCancelar.set(null);
        this.mensajeError.set(
          this.extraerMensajeError(err, 'No fue posible cancelar el agendamiento.')
        );
      }
    });
    this.subscriptions.add(sub);
  }

  abrirModalSimulacro(): void {
    this.modalError.set('');
    this.editandoSimulacro.set(null);
    this.simulacroForm.reset({
      nombre: '',
      descripcion: '',
      personalizarDuracion: false,
      tiempoLimiteMinutos: this.duracionDefault()
    });
    const control = this.simulacroForm.controls.tiempoLimiteMinutos;
    control.clearValidators();
    control.disable();
    control.updateValueAndValidity();
    this.modalSimulacroAbierto.set(true);
  }

  abrirEditarSimulacro(sim: SimulacroResumen): void {
    this.modalError.set('');
    this.editandoSimulacro.set(sim);
    const esPersonalizada = sim.tiempoLimiteMinutos !== this.duracionDefault();
    this.simulacroForm.reset({
      nombre: sim.nombre,
      descripcion: sim.descripcion ?? '',
      personalizarDuracion: esPersonalizada,
      tiempoLimiteMinutos: sim.tiempoLimiteMinutos
    });
    const control = this.simulacroForm.controls.tiempoLimiteMinutos;
    if (esPersonalizada) {
      control.setValidators([Validators.required, Validators.min(1)]);
      control.enable();
    } else {
      control.clearValidators();
      control.disable();
    }
    control.updateValueAndValidity();
    this.modalSimulacroAbierto.set(true);
  }

  cerrarModalSimulacro(): void {
    this.modalSimulacroAbierto.set(false);
    this.editandoSimulacro.set(null);
    this.modalError.set('');
  }

  onPersonalizarDuracionChange(): void {
    const personalizado = Boolean(this.simulacroForm.controls.personalizarDuracion.value);
    const control = this.simulacroForm.controls.tiempoLimiteMinutos;
    if (personalizado) {
      control.setValidators([Validators.required, Validators.min(1)]);
      control.enable();
      if (!control.value || control.value < 1) {
        control.setValue(this.editandoSimulacro()?.tiempoLimiteMinutos ?? this.duracionDefault());
      }
    } else {
      control.clearValidators();
      control.setValue(this.duracionDefault());
      control.disable();
    }
    control.updateValueAndValidity();
  }

  obtenerDuracionSimulacroSeleccionado(): number {
    const idSim = this.form.controls.idSimulacro.value;
    const sim = this.simulacros().find((s) => s.idSimulacro === Number(idSim));
    return sim?.tiempoLimiteMinutos ?? this.duracionDefault();
  }

  guardarSimulacroRapido(): void {
    if (this.simulacroForm.invalid) {
      this.simulacroForm.markAllAsTouched();
      return;
    }
    const raw = this.simulacroForm.getRawValue();
    const usarPersonalizada = Boolean(raw.personalizarDuracion);
    const payload = {
      nombre: String(raw.nombre ?? '').trim(),
      descripcion: raw.descripcion?.trim() || null,
      tiempoLimiteMinutos: usarPersonalizada ? Number(raw.tiempoLimiteMinutos) : null
    };

    this.guardandoSimulacro.set(true);
    this.modalError.set('');

    const editando = this.editandoSimulacro();
    const peticion$ = editando
      ? this.agendamientoService.actualizarSimulacroRapido(editando.idSimulacro, payload)
      : this.agendamientoService.crearSimulacroRapido(payload);

    const sub = peticion$.subscribe({
      next: (resultado) => {
        this.guardandoSimulacro.set(false);
        this.cerrarModalSimulacro();
        this.mensajeExito.set(
          editando
            ? `Simulacro "${resultado.nombre}" actualizado (${resultado.tiempoLimiteMinutos} min).`
            : `Simulacro "${resultado.nombre}" creado en el periodo activo (${resultado.tiempoLimiteMinutos} min).`
        );
        this.cargarTodo();
      },
      error: (err: HttpErrorResponse) => {
        this.guardandoSimulacro.set(false);
        this.modalError.set(
          this.extraerMensajeError(
            err,
            editando ? 'No fue posible actualizar el simulacro.' : 'No fue posible crear el simulacro.'
          )
        );
      }
    });
    this.subscriptions.add(sub);
  }

  onFiltroNodoChange(event: Event): void {
    const val = (event.target as HTMLSelectElement | null)?.value ?? '';
    this.filtroNodoId.set(val ? Number(val) : null);
    this.cargarAgendamientos();
  }

  onFiltroSimulacroChange(event: Event): void {
    const val = (event.target as HTMLSelectElement | null)?.value ?? '';
    this.filtroSimulacroId.set(val ? Number(val) : null);
    this.cargarAgendamientos();
  }

  onFiltroEstadoChange(event: Event): void {
    const val = ((event.target as HTMLSelectElement | null)?.value ?? 'TODOS') as
      | EstadoAgendamiento
      | 'TODOS';
    this.filtroEstado.set(val);
    this.cargarAgendamientos();
  }

  onFechaDesdeChange(event: Event): void {
    this.filtroFechaDesde.set((event.target as HTMLInputElement | null)?.value ?? '');
    this.cargarAgendamientos();
  }

  onFechaHastaChange(event: Event): void {
    this.filtroFechaHasta.set((event.target as HTMLInputElement | null)?.value ?? '');
    this.cargarAgendamientos();
  }

  volverAlPanel(): void {
    this.router.navigate(['/admin']);
  }

  cerrarSesion(): void {
    this.authService.logout();
    this.router.navigate(['/auth/login']);
  }

  private sumarMinutos(hora: string, minutos: number): string {
    const [hStr, mStr] = hora.split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return '';
    const total = h * 60 + m + minutos;
    if (total >= 24 * 60) {
      return '23:59';
    }
    const hh = String(Math.floor(total / 60)).padStart(2, '0');
    const mm = String(total % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  private extraerMensajeError(err: HttpErrorResponse, fallback: string): string {
    const apiMessage = err.error?.message;
    if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
      return apiMessage;
    }
    return fallback;
  }
}
