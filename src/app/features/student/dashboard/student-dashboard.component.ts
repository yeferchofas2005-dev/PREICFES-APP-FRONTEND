import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AgendamientoItem, CalendarioCatalogos } from '../../../core/models/agendamiento.models';
import { AuthService } from '../../../core/services/auth.service';
import { StudentService } from '../../../core/services/student.service';
import { EstudianteResumen, SimulacroEstudiante } from '../../../core/models/student.models';
import { CalendarioSimulacrosComponent } from '../../calendario/calendario-simulacros.component';

@Component({
  selector: 'app-student-dashboard',
  standalone: true,
  imports: [CommonModule, CalendarioSimulacrosComponent],
  templateUrl: './student-dashboard.component.html',
  styleUrl: './student-dashboard.component.css'
})
export class StudentDashboardComponent implements OnInit {
  private authService = inject(AuthService);
  private studentService = inject(StudentService);
  private router = inject(Router);

  resumen = signal<EstudianteResumen | null>(null);
  simulacros = signal<SimulacroEstudiante[]>([]);
  calendario = signal<AgendamientoItem[]>([]);

  isLoadingResumen = signal(true);
  isLoadingSimulacros = signal(true);
  isLoadingCalendario = signal(true);

  proximoSimulacro = computed(() => {
    const items = this.calendario();
    if (items.length === 0) return null;
    const hoy = new Date();
    const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    return items.find((i) => i.fechaProgramada >= hoyIso) ?? items[0];
  });

  calendarioCatalogosEstudiante = computed<CalendarioCatalogos>(() => {
    const items = this.calendario();
    const simMap = new Map<number, { idSimulacro: number; nombre: string; descripcion: null; tiempoLimiteMinutos: number; idPeriodo: number | null; nombrePeriodo: string | null }>();
    const nodoMap = new Map<number, { idNodo: number; nombre: string; localidad: string | null }>();
    const periodoMap = new Map<number, { idPeriodo: number; nombre: string; fechaInicio: string; fechaFin: string; activo: boolean; totalBancos: number; totalSimulacros: number }>();

    for (const item of items) {
      simMap.set(item.idSimulacro, {
        idSimulacro: item.idSimulacro,
        nombre: item.nombreSimulacro,
        descripcion: null,
        tiempoLimiteMinutos: item.tiempoLimiteMinutos,
        idPeriodo: item.idPeriodo,
        nombrePeriodo: item.nombrePeriodo
      });
      nodoMap.set(item.idNodo, {
        idNodo: item.idNodo,
        nombre: item.nombreNodo,
        localidad: item.localidadNodo
      });
      if (item.idPeriodo != null && item.nombrePeriodo) {
        periodoMap.set(item.idPeriodo, {
          idPeriodo: item.idPeriodo,
          nombre: item.nombrePeriodo,
          fechaInicio: item.fechaProgramada,
          fechaFin: item.fechaProgramada,
          activo: true,
          totalBancos: 0,
          totalSimulacros: simMap.size
        });
      }
    }

    const periodos = Array.from(periodoMap.values());
    return {
      periodoActivo: periodos[0] ?? null,
      periodos,
      simulacros: Array.from(simMap.values()),
      nodos: Array.from(nodoMap.values()),
      maxNodosConcurrentesDia: 1,
      duracionSimulacroMinutos: items[0]?.tiempoLimiteMinutos ?? 240
    };
  });

  ngOnInit(): void {
    this.loadResumen();
    this.loadSimulacros();
    this.loadCalendario();
  }

  loadCalendario() {
    this.studentService.getCalendario().subscribe({
      next: (data) => {
        this.calendario.set(data);
        this.isLoadingCalendario.set(false);
      },
      error: () => {
        this.isLoadingCalendario.set(false);
      }
    });
  }

  loadResumen() {
    this.studentService.getResumen().subscribe({
      next: (data) => {
        this.resumen.set(data);
        this.isLoadingResumen.set(false);
      },
      error: (err) => {
        console.error('Error loading student summary:', err);
        this.isLoadingResumen.set(false);
      }
    });
  }

  loadSimulacros() {
    this.studentService.getSimulacros().subscribe({
      next: (data) => {
        this.simulacros.set(data);
        this.isLoadingSimulacros.set(false);
      },
      error: (err) => {
        console.error('Error loading simulacros:', err);
        this.isLoadingSimulacros.set(false);
      }
    });
  }

  logout(event: Event) {
    event.preventDefault();
    this.authService.logout();
    this.router.navigate(['/auth/login']);
  }

  goToStats(id: number) {
    this.router.navigate(['/student/stats']);
  }

  startTest(id: number) {
    this.router.navigate(['/student/exam', id]);
  }

  formatTime(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins} min ${secs} s` : `${secs} s`;
  }
}
