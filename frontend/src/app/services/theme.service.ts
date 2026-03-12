import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private dark = true;

  constructor() {
    const saved = localStorage.getItem('ss-theme');
    this.dark = saved ? saved === 'dark' : true;
    this.apply();
  }

  isDark(): boolean {
    return this.dark;
  }

  toggle(): void {
    this.dark = !this.dark;
    localStorage.setItem('ss-theme', this.dark ? 'dark' : 'light');
    this.apply();
  }

  private apply(): void {
    document.documentElement.classList.toggle('light', !this.dark);
  }
}
