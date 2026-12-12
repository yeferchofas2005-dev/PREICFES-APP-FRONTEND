import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription, catchError, forkJoin, of } from 'rxjs';
import {
  AsignacionCatalogos,
  AsignacionSalonItem,
  AsignacionSalonRequest,
  DiaClaseFinSemana,
  EstudianteGrupoItem,
  GrupoAsignacionItem,
  GrupoRequest,
  ProgramacionFinSemana,
  TipoAsignacionSalon
} from '../../../core/models/asignacion.models';
import { NodoGestion, SalonItem } from '../../../core/models/infraestructura.models';
import { AsignacionService } from '../../../core/services/asignacion.service';
import { AuthService } from '../../../core/services/auth.service';
import { InfraestructuraService } from '../../../core/services/infraestructura.service';

export type TabCoordinadorSalones = 'SALONES' | 'FIN_SEMANA' | 'FIJAS' | 'GRUPOS';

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
  private readonly asignacionService = inject(AsignacionService);
  private readonly subscriptions = new Subscription();

  user = this.authService.currentUser;
  userInitials = computed(() => {
    const u = this.user();
    if (!u) return 'CO';
    return `${u.nombres.charAt(0)}${u.apellidos.charAt(0)}`.toUpperCase();
  });

  tabActiva = signal<TabCoordinadorSalones>('SALONES');

  // Estado HU-08: Salones del nodo
  miNodo = signal<NodoGestion | null>(null);
  salones = signal<SalonItem[]>([]);
  filtroBusqueda = signal('');
  filtroEstado = signal<'TODOS' | 'ACTIVOS' | 'INACTIVOS'>('ACTIVOS');
  modalAbierto = signal(false);
  editandoSalon = signal<SalonItem | null>(null);

  // Estado HU-09: Grupos, estudiantes y asignaciones fijas/temporales
  catalogos = signal<AsignacionCatalogos | null>(null);
  advertenciaAsignaciones = signal('');
  grupos = signal<GrupoAsignacionItem[]>([]);
  asignacionesFijas = signal<AsignacionSalonItem[]>([]);
  asignacionesTemporales = signal<AsignacionSalonItem[]>([]);
  programacionFecha = signal<ProgramacionFinSemana | null>(null);

  fechaSeleccionada = signal(this.calcularProximoFinDeSemana(6));
  filtroDiaFijas = signal<'TODOS' | DiaClaseFinSemana>('TODOS');
  filtroBusquedaFijas = signal('');
  filtroEstadoFijas = signal<'ACTIVAS' | 'TODAS'>('ACTIVAS');

  grupoSeleccionadoId = signal<number | null>(null);
  estudiantes = signal<EstudianteGrupoItem[]>([]);
  paginaEstudiantes = signal(0);
  totalPaginasEstudiantes = signal(0);
  totalEstudiantesNodo = signal(0);
  filtroBusquedaEstudiantes = signal('');
  filtroGrupoEstudiantes = signal<'TODOS' | 'SIN_GRUPO' | 'GRUPO_SELECCIONADO'>('TODOS');
  estudiantesSeleccionados = signal<number[]>([]);

  modalAsignacionAbierto = signal(false);
  editandoAsignacion = signal<AsignacionSalonItem | null>(null);
  tipoAsignacionForm = signal<TipoAsignacionSalon>('FIJA');

  modalGrupoAbierto = signal(false);
  editandoGrupo = signal<GrupoAsignacionItem | null>(null);

  // Estados compartidos
  cargando = signal(true);
  cargandoFecha = signal(false);
  cargandoEstudiantes = signal(false);
  guardando = signal(false);
  procesandoEstadoId = signal<number | null>(null);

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

  salonesActivos = computed(() => this.salones().filter((s) => s.activo));
  totalActivos = computed(() => this.salonesActivos().length);
  capacidadTotalActiva = computed(() =>
    this.salonesActivos().reduce((acc, s) => acc + s.capacidad, 0)
  );

  asignacionesPorSalonId = computed(() => {
    const mapa = new Map<number, AsignacionSalonItem[]>();
    for (const a of this.asignacionesFijas()) {
      if (!a.activo) continue;
      const lista = mapa.get(a.idSalon) ?? [];
      lista.push(a);
      mapa.set(a.idSalon, lista);
    }
    return mapa;
  });

  gruposActivos = computed(() => this.grupos().filter((g) => g.activo));
  totalGruposActivos = computed(() => this.gruposActivos().length);
  totalFijasActivas = computed(() => this.asignacionesFijas().filter((a) => a.activo).length);
  totalTemporalesActivas = computed(() => this.asignacionesTemporales().filter((a) => a.activo).length);

  grupoSeleccionado = computed(() => {
    const id = this.grupoSeleccionadoId();
    return this.grupos().find((g) => g.idGrupo === id) ?? null;
  });

  fijasFiltradas = computed(() => {
    const dia = this.filtroDiaFijas();
    const q = this.filtroBusquedaFijas().trim().toLowerCase();
    const estado = this.filtroEstadoFijas();

    return this.asignacionesFijas().filter((a) => {
      if (estado === 'ACTIVAS' && !a.activo) return false;
      if (dia !== 'TODOS' && a.diaSemana !== dia) return false;
      if (q) {
        const texto = `${a.nombreGrupo} ${a.nombreSalon} ${a.nombreProfesor}`.toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  });

  todosPaginaSeleccionados = computed(() => {
    const actuales = this.estudiantes();
    if (actuales.length === 0) return false;
    const sel = new Set(this.estudiantesSeleccionados());
    return actuales.every((e) => sel.has(e.idUsuario));
  });

  form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    capacidad: [30, [Validators.required, Validators.min(1), Validators.max(500)]],
    activo: [true]
  });

  asignacionForm = this.fb.nonNullable.group({
    idGrupo: [0, [Validators.required, Validators.min(1)]],
    idSalon: [0, [Validators.required, Validators.min(1)]],
    idProfesor: [0, [Validators.required, Validators.min(1)]],
    tipoAsignacion: ['FIJA' as TipoAsignacionSalon, [Validators.required]],
    diaSemana: ['SABADO' as DiaClaseFinSemana | ''],
    fechaEspecifica: [''],
    horaInicio: ['08:00', [Validators.required]],
    horaFin: ['12:00', [Validators.required]],
    codocenciaAutorizada: [false],
    observaciones: ['', [Validators.maxLength(255)]]
  });

  grupoForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    idProfesorBase: [0, [Validators.required, Validators.min(1)]],
    activo: [true]
  });

  ngOnInit(): void {
    this.cargarDatos();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  cambiarTab(tab: TabCoordinadorSalones): void {
    this.tabActiva.set(tab);
    this.mensajeExito.set('');
    this.mensajeError.set('');
  }

  cargarDatos(): void {
    this.cargando.set(true);
    this.mensajeError.set('');
    this.advertenciaAsignaciones.set('');

    const sub = this.infraService.obtenerMiNodoConSalones().subscribe({
      next: (res) => {
        this.miNodo.set(res.nodo);
        this.salones.set(res.salones);
        this.cargarBloqueAsignaciones();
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

  private cargarBloqueAsignaciones(): void {
    const sub = forkJoin({
      catalogos: this.asignacionService.obtenerCatalogos().pipe(
        catchError((err: HttpErrorResponse) => {
          this.advertenciaAsignaciones.set(
            this.extraerMensajeError(err, 'No hay un periodo académico activo para gestionar asignaciones.')
          );
          return of(null);
        })
      ),
      grupos: this.asignacionService.listarGrupos().pipe(catchError(() => of([]))),
      fijas: this.asignacionService.listarAsignacionesFijas().pipe(catchError(() => of([]))),
      temporales: this.asignacionService.listarAsignacionesTemporales().pipe(catchError(() => of([]))),
      programacion: this.asignacionService
        .obtenerProgramacionPorFecha(this.fechaSeleccionada())
        .pipe(catchError(() => of(null)))
    }).subscribe({
      next: ({ catalogos, grupos, fijas, temporales, programacion }) => {
        this.catalogos.set(catalogos);
        this.grupos.set(grupos);
        this.asignacionesFijas.set(fijas);
        this.asignacionesTemporales.set(temporales);
        this.programacionFecha.set(programacion);

        if (this.grupoSeleccionadoId() === null && grupos.length > 0) {
          const primeroActivo = grupos.find((g) => g.activo) ?? grupos[0];
          this.grupoSeleccionadoId.set(primeroActivo.idGrupo);
        }

        this.cargando.set(false);
        if (catalogos) {
          this.cargarEstudiantes(0);
        }
      },
      error: () => {
        this.cargando.set(false);
      }
    });
    this.subscriptions.add(sub);
  }

  // ===== CRUD Salones (HU-08) =====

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

  // ===== Programación por Fecha y Asignaciones (HU-09) =====

  seleccionarFecha(nuevaFecha: string): void {
    if (!nuevaFecha) return;
    this.fechaSeleccionada.set(nuevaFecha);
    this.consultarProgramacionFecha();
  }

  irProximoSabado(): void {
    this.seleccionarFecha(this.calcularProximoFinDeSemana(6));
  }

  irProximoDomingo(): void {
    this.seleccionarFecha(this.calcularProximoFinDeSemana(0));
  }

  consultarProgramacionFecha(): void {
    this.cargandoFecha.set(true);
    const sub = this.asignacionService.obtenerProgramacionPorFecha(this.fechaSeleccionada()).subscribe({
      next: (prog) => {
        this.programacionFecha.set(prog);
        this.cargandoFecha.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.mensajeError.set(
          this.extraerMensajeError(err, 'No fue posible consultar la programación para esa fecha.')
        );
        this.cargandoFecha.set(false);
      }
    });
    this.subscriptions.add(sub);
  }

  abrirCrearAsignacion(tipo: TipoAsignacionSalon, idSalonPreseleccionado?: number): void {
    this.editandoAsignacion.set(null);
    this.modalError.set('');
    this.tipoAsignacionForm.set(tipo);

    const cat = this.catalogos();
    const primerGrupo = this.gruposActivos()[0]?.idGrupo ?? 0;
    const salonInicial = idSalonPreseleccionado ?? cat?.salones[0]?.idSalon ?? this.salonesActivos()[0]?.idSalon ?? 0;
    const primerProfesor = cat?.profesores[0]?.idUsuario ?? 0;

    this.asignacionForm.reset({
      idGrupo: primerGrupo,
      idSalon: salonInicial,
      idProfesor: primerProfesor,
      tipoAsignacion: tipo,
      diaSemana: tipo === 'FIJA' ? 'SABADO' : '',
      fechaEspecifica: tipo === 'TEMPORAL' ? this.fechaSeleccionada() : '',
      horaInicio: '08:00',
      horaFin: '12:00',
      codocenciaAutorizada: false,
      observaciones: ''
    });

    this.modalAsignacionAbierto.set(true);
  }

  abrirCambioTemporalDesdeBase(base: AsignacionSalonItem): void {
    this.editandoAsignacion.set(null);
    this.modalError.set('');
    this.tipoAsignacionForm.set('TEMPORAL');

    this.asignacionForm.reset({
      idGrupo: base.idGrupo,
      idSalon: base.idSalon,
      idProfesor: base.idProfesor,
      tipoAsignacion: 'TEMPORAL',
      diaSemana: '',
      fechaEspecifica: this.fechaSeleccionada(),
      horaInicio: this.normalizarHoraInput(base.horaInicio),
      horaFin: this.normalizarHoraInput(base.horaFin),
      codocenciaAutorizada: Boolean(base.codocenciaAutorizada),
      observaciones: 'Cambio puntual para fin de semana'
    });

    this.modalAsignacionAbierto.set(true);
  }

  abrirEditarAsignacion(item: AsignacionSalonItem): void {
    this.editandoAsignacion.set(item);
    this.modalError.set('');
    this.tipoAsignacionForm.set(item.tipoAsignacion);

    this.asignacionForm.reset({
      idGrupo: item.idGrupo,
      idSalon: item.idSalon,
      idProfesor: item.idProfesor,
      tipoAsignacion: item.tipoAsignacion,
      diaSemana: item.diaSemana ?? 'SABADO',
      fechaEspecifica: item.fechaEspecifica ?? '',
      horaInicio: this.normalizarHoraInput(item.horaInicio),
      horaFin: this.normalizarHoraInput(item.horaFin),
      codocenciaAutorizada: Boolean(item.codocenciaAutorizada),
      observaciones: item.observaciones ?? ''
    });

    this.modalAsignacionAbierto.set(true);
  }

  onTipoAsignacionChange(nuevoTipo: string): void {
    const tipo = nuevoTipo === 'TEMPORAL' ? 'TEMPORAL' : 'FIJA';
    this.tipoAsignacionForm.set(tipo);
    if (tipo === 'TEMPORAL' && !this.asignacionForm.controls.fechaEspecifica.value) {
      this.asignacionForm.controls.fechaEspecifica.setValue(this.fechaSeleccionada());
    }
    if (tipo === 'FIJA' && !this.asignacionForm.controls.diaSemana.value) {
      this.asignacionForm.controls.diaSemana.setValue('SABADO');
    }
  }

  cerrarModalAsignacion(): void {
    if (this.guardando()) return;
    this.modalAsignacionAbierto.set(false);
    this.editandoAsignacion.set(null);
    this.modalError.set('');
  }

  guardarAsignacion(): void {
    if (this.asignacionForm.invalid) {
      this.asignacionForm.markAllAsTouched();
      this.modalError.set('Completa los campos obligatorios de grupo, salón, profesor y franja horaria.');
      return;
    }

    const v = this.asignacionForm.getRawValue();
    const tipo = this.tipoAsignacionForm();

    if (tipo === 'FIJA' && !v.diaSemana) {
      this.modalError.set('Debes seleccionar el día fijo (Sábado o Domingo).');
      return;
    }
    if (tipo === 'TEMPORAL' && !v.fechaEspecifica) {
      this.modalError.set('Debes seleccionar la fecha específica para el cambio temporal.');
      return;
    }

    const payload: AsignacionSalonRequest = {
      idGrupo: Number(v.idGrupo),
      idSalon: Number(v.idSalon),
      idProfesor: Number(v.idProfesor),
      tipoAsignacion: tipo,
      diaSemana: tipo === 'FIJA' ? (v.diaSemana as DiaClaseFinSemana) : null,
      fechaEspecifica: tipo === 'TEMPORAL' ? v.fechaEspecifica : null,
      horaInicio: v.horaInicio,
      horaFin: v.horaFin,
      codocenciaAutorizada: Boolean(v.codocenciaAutorizada),
      observaciones: v.observaciones.trim() || null
    };

    this.guardando.set(true);
    this.modalError.set('');

    const edicion = this.editandoAsignacion();
    const obs$ = edicion
      ? this.asignacionService.actualizarAsignacion(edicion.idAsignacion, payload)
      : this.asignacionService.crearAsignacion(payload);

    const sub = obs$.subscribe({
      next: (guardada) => {
        this.guardando.set(false);
        this.modalAsignacionAbierto.set(false);
        this.editandoAsignacion.set(null);
        this.mensajeExito.set(
          edicion
            ? 'Asignación actualizada correctamente.'
            : `Asignación ${guardada.tipoAsignacion === 'TEMPORAL' ? 'temporal' : 'fija'} registrada correctamente.`
        );
        if (guardada.fechaEspecifica) {
          this.fechaSeleccionada.set(guardada.fechaEspecifica);
        }
        this.refrescarAsignacionesYFecha();
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.modalError.set(this.extraerMensajeError(err, 'No se pudo guardar la asignación.'));
      }
    });

    this.subscriptions.add(sub);
  }

  toggleEstadoAsignacion(item: AsignacionSalonItem): void {
    this.procesandoEstadoId.set(item.idAsignacion);
    this.mensajeError.set('');
    this.mensajeExito.set('');

    const sub = this.asignacionService.cambiarEstadoAsignacion(item.idAsignacion, !item.activo).subscribe({
      next: (actualizada) => {
        this.procesandoEstadoId.set(null);
        this.mensajeExito.set(
          actualizada.activo ? 'Asignación activada correctamente.' : 'Asignación desactivada correctamente.'
        );
        this.refrescarAsignacionesYFecha();
      },
      error: (err: HttpErrorResponse) => {
        this.procesandoEstadoId.set(null);
        this.mensajeError.set(
          this.extraerMensajeError(err, 'No se pudo cambiar el estado de la asignación.')
        );
      }
    });

    this.subscriptions.add(sub);
  }

  private refrescarAsignacionesYFecha(): void {
    const sub = forkJoin({
      fijas: this.asignacionService.listarAsignacionesFijas(),
      temporales: this.asignacionService.listarAsignacionesTemporales(),
      programacion: this.asignacionService.obtenerProgramacionPorFecha(this.fechaSeleccionada())
    }).subscribe({
      next: ({ fijas, temporales, programacion }) => {
        this.asignacionesFijas.set(fijas);
        this.asignacionesTemporales.set(temporales);
        this.programacionFecha.set(programacion);
      },
      error: (err: HttpErrorResponse) => {
        this.mensajeError.set(this.extraerMensajeError(err, 'Error actualizando la programación.'));
      }
    });
    this.subscriptions.add(sub);
  }

  // ===== Grupos y Estudiantes del Nodo =====

  abrirCrearGrupo(): void {
    this.editandoGrupo.set(null);
    this.modalError.set('');
    const primerProfesor = this.catalogos()?.profesores[0]?.idUsuario ?? 0;

    this.grupoForm.reset({
      nombre: '',
      idProfesorBase: primerProfesor,
      activo: true
    });
    this.modalGrupoAbierto.set(true);
  }

  abrirEditarGrupo(grupo: GrupoAsignacionItem): void {
    this.editandoGrupo.set(grupo);
    this.modalError.set('');

    this.grupoForm.reset({
      nombre: grupo.nombre,
      idProfesorBase: grupo.idProfesorBase,
      activo: grupo.activo
    });
    this.modalGrupoAbierto.set(true);
  }

  cerrarModalGrupo(): void {
    if (this.guardando()) return;
    this.modalGrupoAbierto.set(false);
    this.editandoGrupo.set(null);
    this.modalError.set('');
  }

  guardarGrupo(): void {
    if (this.grupoForm.invalid) {
      this.grupoForm.markAllAsTouched();
      this.modalError.set('Ingresa el nombre del grupo y selecciona un profesor base.');
      return;
    }

    const v = this.grupoForm.getRawValue();
    const payload: GrupoRequest = {
      nombre: v.nombre.trim(),
      idProfesorBase: Number(v.idProfesorBase),
      activo: v.activo
    };

    this.guardando.set(true);
    this.modalError.set('');

    const edicion = this.editandoGrupo();
    const obs$ = edicion
      ? this.asignacionService.actualizarGrupo(edicion.idGrupo, payload)
      : this.asignacionService.crearGrupo(payload);

    const sub = obs$.subscribe({
      next: (grupoGuardado) => {
        this.guardando.set(false);
        this.modalGrupoAbierto.set(false);
        this.editandoGrupo.set(null);
        this.grupoSeleccionadoId.set(grupoGuardado.idGrupo);
        this.mensajeExito.set(
          edicion
            ? `Grupo "${grupoGuardado.nombre}" actualizado.`
            : `Grupo "${grupoGuardado.nombre}" creado en el periodo activo.`
        );
        this.recargarGruposYEstudiantes();
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.modalError.set(this.extraerMensajeError(err, 'No se pudo guardar el grupo.'));
      }
    });

    this.subscriptions.add(sub);
  }

  toggleEstadoGrupo(grupo: GrupoAsignacionItem): void {
    this.procesandoEstadoId.set(grupo.idGrupo);
    this.mensajeError.set('');
    this.mensajeExito.set('');

    const sub = this.asignacionService.cambiarEstadoGrupo(grupo.idGrupo, !grupo.activo).subscribe({
      next: (actualizado) => {
        this.procesandoEstadoId.set(null);
        this.mensajeExito.set(
          `Grupo "${actualizado.nombre}" ${actualizado.activo ? 'activado' : 'desactivado'}.`
        );
        this.recargarGruposYEstudiantes();
      },
      error: (err: HttpErrorResponse) => {
        this.procesandoEstadoId.set(null);
        this.mensajeError.set(this.extraerMensajeError(err, 'No se pudo cambiar el estado del grupo.'));
      }
    });

    this.subscriptions.add(sub);
  }

  seleccionarGrupoParaMatricula(idGrupo: number): void {
    this.grupoSeleccionadoId.set(idGrupo);
    this.estudiantesSeleccionados.set([]);
    if (this.filtroGrupoEstudiantes() === 'GRUPO_SELECCIONADO') {
      this.cargarEstudiantes(0);
    }
  }

  cambiarFiltroGrupoEstudiantes(filtro: 'TODOS' | 'SIN_GRUPO' | 'GRUPO_SELECCIONADO'): void {
    this.filtroGrupoEstudiantes.set(filtro);
    this.estudiantesSeleccionados.set([]);
    this.cargarEstudiantes(0);
  }

  buscarEstudiantes(valor: string): void {
    this.filtroBusquedaEstudiantes.set(valor);
    this.cargarEstudiantes(0);
  }

  cargarEstudiantes(page: number): void {
    this.cargandoEstudiantes.set(true);
    const filtroTipo = this.filtroGrupoEstudiantes();
    const idGrupoFiltro = filtroTipo === 'GRUPO_SELECCIONADO' ? this.grupoSeleccionadoId() : null;

    const sub = this.asignacionService
      .listarEstudiantesNodo({
        busqueda: this.filtroBusquedaEstudiantes(),
        idGrupo: idGrupoFiltro,
        soloSinGrupo: filtroTipo === 'SIN_GRUPO',
        page,
        size: 15
      })
      .subscribe({
        next: (resp) => {
          this.estudiantes.set(resp.contenido);
          this.paginaEstudiantes.set(resp.paginaActual);
          this.totalPaginasEstudiantes.set(resp.totalPaginas);
          this.totalEstudiantesNodo.set(resp.totalElementos);
          this.cargandoEstudiantes.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.mensajeError.set(
            this.extraerMensajeError(err, 'No se pudo cargar el listado de estudiantes del nodo.')
          );
          this.cargandoEstudiantes.set(false);
        }
      });

    this.subscriptions.add(sub);
  }

  toggleSeleccionEstudiante(idUsuario: number): void {
    const actuales = new Set(this.estudiantesSeleccionados());
    if (actuales.has(idUsuario)) {
      actuales.delete(idUsuario);
    } else {
      actuales.add(idUsuario);
    }
    this.estudiantesSeleccionados.set(Array.from(actuales));
  }

  toggleSeleccionarTodosPagina(): void {
    const pagina = this.estudiantes();
    const actuales = new Set(this.estudiantesSeleccionados());
    if (this.todosPaginaSeleccionados()) {
      for (const e of pagina) {
        actuales.delete(e.idUsuario);
      }
    } else {
      for (const e of pagina) {
        actuales.add(e.idUsuario);
      }
    }
    this.estudiantesSeleccionados.set(Array.from(actuales));
  }

  vincularSeleccionadosAGrupo(): void {
    const idGrupo = this.grupoSeleccionadoId();
    const ids = this.estudiantesSeleccionados();
    if (!idGrupo || ids.length === 0) return;

    this.guardando.set(true);
    this.mensajeError.set('');
    this.mensajeExito.set('');

    const sub = this.asignacionService.vincularEstudiantesAGrupo(idGrupo, ids).subscribe({
      next: (grupoActualizado) => {
        this.guardando.set(false);
        this.estudiantesSeleccionados.set([]);
        this.mensajeExito.set(
          `Se vincularon ${ids.length} estudiante(s) al grupo "${grupoActualizado.nombre}".`
        );
        this.recargarGruposYEstudiantes();
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.mensajeError.set(
          this.extraerMensajeError(err, 'No se pudo vincular los estudiantes al grupo.')
        );
      }
    });
    this.subscriptions.add(sub);
  }

  removerSeleccionadosDeGrupo(): void {
    const idGrupo = this.grupoSeleccionadoId();
    const ids = this.estudiantesSeleccionados();
    if (!idGrupo || ids.length === 0) return;

    this.guardando.set(true);
    this.mensajeError.set('');
    this.mensajeExito.set('');

    const sub = this.asignacionService.removerEstudiantesDeGrupo(idGrupo, ids).subscribe({
      next: (grupoActualizado) => {
        this.guardando.set(false);
        this.estudiantesSeleccionados.set([]);
        this.mensajeExito.set(
          `Se desvincularon los estudiantes seleccionados del grupo "${grupoActualizado.nombre}".`
        );
        this.recargarGruposYEstudiantes();
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.mensajeError.set(
          this.extraerMensajeError(err, 'No se pudo desvincular los estudiantes del grupo.')
        );
      }
    });
    this.subscriptions.add(sub);
  }

  private recargarGruposYEstudiantes(): void {
    const sub = forkJoin({
      grupos: this.asignacionService.listarGrupos(),
      programacion: this.asignacionService.obtenerProgramacionPorFecha(this.fechaSeleccionada()),
      fijas: this.asignacionService.listarAsignacionesFijas()
    }).subscribe({
      next: ({ grupos, programacion, fijas }) => {
        this.grupos.set(grupos);
        this.programacionFecha.set(programacion);
        this.asignacionesFijas.set(fijas);
        this.cargarEstudiantes(this.paginaEstudiantes());
      },
      error: (err: HttpErrorResponse) => {
        this.mensajeError.set(this.extraerMensajeError(err, 'Error recargando los grupos.'));
      }
    });
    this.subscriptions.add(sub);
  }

  asignacionesDeSalon(idSalon: number): AsignacionSalonItem[] {
    return this.asignacionesPorSalonId().get(idSalon) ?? [];
  }

  esEstudianteSeleccionado(idUsuario: number): boolean {
    return this.estudiantesSeleccionados().includes(idUsuario);
  }

  formatearHora(hora: string | null | undefined): string {
    if (!hora) return '';
    return hora.slice(0, 5);
  }

  volverAlPanel(): void {
    this.router.navigate(['/coordinador']);
  }

  cerrarSesion(): void {
    this.authService.logout();
    this.router.navigate(['/auth/login']);
  }

  private normalizarHoraInput(hora: string | null | undefined): string {
    if (!hora) return '08:00';
    return hora.slice(0, 5);
  }

  private calcularProximoFinDeSemana(targetDay: number): string {
    const hoy = new Date();
    const diff = (targetDay - hoy.getDay() + 7) % 7;
    const target = new Date(hoy);
    target.setDate(hoy.getDate() + diff);
    const yyyy = target.getFullYear();
    const mm = String(target.getMonth() + 1).padStart(2, '0');
    const dd = String(target.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  private extraerMensajeError(err: HttpErrorResponse, fallback: string): string {
    const apiMessage = err.error?.message;
    if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
      return apiMessage;
    }
    return fallback;
  }
}
