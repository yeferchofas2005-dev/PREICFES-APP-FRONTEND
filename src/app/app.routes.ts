import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth.routes').then(m => m.AUTH_ROUTES)
  },
  {
    path: 'student',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['ESTUDIANTE'] },
    loadChildren: () => import('./features/student/student.routes').then(m => m.STUDENT_ROUTES)
  },
  {
    path: 'profesor',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['PROFESOR'] },
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/profesor/dashboard/profesor-dashboard.component').then(
            m => m.ProfesorDashboardComponent
          )
      },
      {
        path: 'calendario',
        loadComponent: () =>
          import('./features/calendario/calendario-simulacros.component').then(
            m => m.CalendarioSimulacrosComponent
          )
      }
    ]
  },
  {
    path: 'coordinador',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['DIRECTIVO'] },
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/coordinador/dashboard/coordinador-dashboard.component').then(
            m => m.CoordinadorDashboardComponent
          )
      },
      {
        path: 'usuarios',
        data: { scope: 'directivo' },
        loadComponent: () =>
          import('./features/users/user-management.component').then(
            m => m.UserManagementComponent
          )
      },
      {
        path: 'calendario',
        loadComponent: () =>
          import('./features/calendario/calendario-simulacros.component').then(
            m => m.CalendarioSimulacrosComponent
          )
      },
      {
        path: 'salones',
        loadComponent: () =>
          import('./features/coordinador/salones/salones-coordinador.component').then(
            m => m.SalonesCoordinadorComponent
          )
      },
      {
        path: 'asignaciones',
        redirectTo: 'salones',
        pathMatch: 'full'
      }
    ]
  },
  {
    path: 'admin',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['ADMIN'] },
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/admin/dashboard/admin-dashboard.component').then(
            m => m.AdminDashboardComponent
          )
      },
      {
        path: 'usuarios',
        data: { scope: 'admin' },
        loadComponent: () =>
          import('./features/users/user-management.component').then(
            m => m.UserManagementComponent
          )
      },
      {
        path: 'parametros',
        loadComponent: () =>
          import('./features/admin/parametros/parametros-generales.component').then(
            m => m.ParametrosGeneralesComponent
          )
      },
      {
        path: 'periodos',
        loadComponent: () =>
          import('./features/admin/periodos/periodos-academicos.component').then(
            m => m.PeriodosAcademicosComponent
          )
      },
      {
        path: 'agendamiento',
        loadComponent: () =>
          import('./features/admin/agendamiento/agendamiento-simulacros.component').then(
            m => m.AgendamientoSimulacrosComponent
          )
      },
      {
        path: 'calendario',
        loadComponent: () =>
          import('./features/calendario/calendario-simulacros.component').then(
            m => m.CalendarioSimulacrosComponent
          )
      },
      {
        path: 'infraestructura',
        loadComponent: () =>
          import('./features/admin/infraestructura/infraestructura-admin.component').then(
            m => m.InfraestructuraAdminComponent
          )
      }
    ]
  },
  {
    path: '',
    redirectTo: 'auth',
    pathMatch: 'full'
  },
  {
    path: '**',
    redirectTo: 'auth'
  }
];
