import { Component, ElementRef, HostListener, OnInit } from '@angular/core';

@Component({
  selector: 'app-world-map-background',
  standalone: true,
  templateUrl: './world-map-background.component.html',
  styleUrl: './world-map-background.component.scss',
})
export class WorldMapBackgroundComponent {
  constructor(private el: ElementRef) {}

  @HostListener('window:mousemove', ['$event'])
  onMouseMove(e: MouseEvent) {
    const host = this.el.nativeElement as HTMLElement;
    const rect = host.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    host.style.setProperty('--mx', `${x}px`);
    host.style.setProperty('--my', `${y}px`);
  }
}
