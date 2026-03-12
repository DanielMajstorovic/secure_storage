import { Component, OnInit, HostListener } from '@angular/core';
import {
  Router,
  RouterOutlet,
  RouterLink,
  RouterLinkActive,
} from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent implements OnInit {
  collapsed = false;
  menuOpen = false;
  mobileMenuOpen = false;
  email = '';

  constructor(
    private authService: AuthService,
    private router: Router,
    public themeService: ThemeService,
  ) {}

  ngOnInit() {
    this.email = this.authService.getEmail() ?? '';
  }

  get initial(): string {
    return this.email.substring(0, 2).toUpperCase() || '?';
  }

  @HostListener('document:click')
  closeMenu() {
    this.menuOpen = false;
  }

  async onLogout() {
    await this.authService.logout();
    this.router.navigate(['/login']);
  }
}
