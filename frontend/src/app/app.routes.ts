import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent) },
  { path: 'register', loadComponent: () => import('./pages/register/register.component').then(m => m.RegisterComponent) },
  { path: 'recovery', loadComponent: () => import('./pages/recovery/recovery.component').then(m => m.RecoveryComponent) },
  { path: 'share/:token', loadComponent: () => import('./pages/share-view/share-view.component').then(m => m.ShareViewComponent) },
  {
    path: 'dashboard',
    loadComponent: () => import('./pages/dashboard/dashboard.component').then(m => m.DashboardComponent),
    canActivate: [authGuard],
    children: [
      { path: 'files', loadComponent: () => import('./pages/dashboard/my-files/my-files.component').then(m => m.MyFilesComponent) },
      { path: 'shared', loadComponent: () => import('./pages/dashboard/shared/shared.component').then(m => m.SharedComponent) },
      { path: 'trash', loadComponent: () => import('./pages/dashboard/trash/trash.component').then(m => m.TrashComponent) },
      { path: 'settings', loadComponent: () => import('./pages/dashboard/settings/settings.component').then(m => m.SettingsComponent) },
      { path: '', redirectTo: 'files', pathMatch: 'full' }
    ]
  },
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: '**', redirectTo: 'dashboard' }
];
