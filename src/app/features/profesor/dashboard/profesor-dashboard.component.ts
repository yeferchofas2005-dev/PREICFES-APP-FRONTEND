import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CalendarioSimulacrosComponent } from '../../calendario/calendario-simulacros.component';
import { RoleHomeShellComponent } from '../../../shared/components/role-home-shell/role-home-shell.component';

@Component({
  selector: 'app-profesor-dashboard',
  standalone: true,
  imports: [RoleHomeShellComponent, RouterLink, CalendarioSimulacrosComponent],
  template: `
    <app-role-home-shell
      roleLabel="Profesor"
      title="Panel de Profesor"
      subtitle="Consulta de salón asignado, listado de estudiantes del fin de semana y calendario oficial de simulacros."
    >
      <section class="modules-grid">
        <a routerLink="/profesor/calendario" class="module-card">
          <span class="module-tag">Épica 02 · HU-07</span>
          <h3>Calendario de Simulacros (Pantalla completa)</h3>
          <p>Visualizar fechas y horarios oficiales de simulacros por día, mes, año o periodo (solo lectura).</p>
          <span class="module-cta">Abrir calendario completo →</span>
        </a>
      </section>

      <section class="calendar-embedded-section" aria-label="Calendario de simulacros en vivo">
        <div class="section-heading">
          <h3>Calendario oficial de simulacros</h3>
          <span>Vista rápida de solo lectura para planificar tus clases</span>
        </div>
        <app-calendario-simulacros [embedded]="true" />
      </section>
    </app-role-home-shell>
  `,
  styles: [`
    .modules-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
      gap: 1.25rem;
      margin-top: 1.5rem;
    }
    .module-card {
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
      background: #ffffff;
      border-radius: 12px;
      padding: 1.5rem;
      text-decoration: none;
      color: #1f2a63;
      box-shadow: 0 4px 16px rgba(31, 42, 99, 0.08);
      border-top: 4px solid #2f5fd0;
      transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    .module-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 22px rgba(31, 42, 99, 0.13);
    }
    .module-tag {
      font-size: 0.72rem;
      font-weight: 700;
      color: #2f5fd0;
      text-transform: uppercase;
    }
    .module-card h3 {
      margin: 0;
      font-size: 1.15rem;
    }
    .module-card p {
      margin: 0;
      color: #4b5563;
      font-size: 0.9rem;
      line-height: 1.45;
    }
    .module-cta {
      margin-top: 0.5rem;
      font-weight: 600;
      color: #2f5fd0;
      font-size: 0.9rem;
    }
    .calendar-embedded-section {
      margin-top: 1.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .section-heading {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .section-heading h3 {
      margin: 0;
      font-size: 1.15rem;
      color: #1f2a63;
    }
    .section-heading span {
      font-size: 0.84rem;
      color: #64748b;
    }
  `]
})
export class ProfesorDashboardComponent {}
