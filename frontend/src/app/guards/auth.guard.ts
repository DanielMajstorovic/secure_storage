import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { filter, map, take } from 'rxjs';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isSessionChecked()) {
    if (authService.isAuthenticated()) return true;
    router.navigate(['/login']);
    return false;
  }

  return authService.authenticated$.pipe(
    filter(() => authService.isSessionChecked()),
    take(1),
    map((authenticated) => {
      if (authenticated) return true;
      router.navigate(['/login']);
      return false;
    }),
  );
};
