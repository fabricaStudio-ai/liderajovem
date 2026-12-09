import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { UiIcon, UiIconName } from './ui-icon';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ui-swipe-card',
  imports: [UiIcon],
  template: `
    <div class="relative rounded-3xl overflow-hidden select-none">
      <!-- Reveal background layer -->
      @if (offsetX() !== 0) {
        <div
          class="absolute inset-0 flex items-center justify-between px-5 pointer-events-none"
          [class.bg-[#22C55E]]="offsetX() > 0"
          [class.bg-[#6D5DFB]]="offsetX() < 0"
        >
          @if (offsetX() > 0) {
            <div class="flex items-center gap-2 text-white text-xs font-bold">
              <app-ui-icon [name]="rightIcon()" [size]="18" />
              <span>{{ rightLabel() }}</span>
            </div>
          } @else {
            <span></span>
          }

          @if (offsetX() < 0) {
            <div class="flex items-center gap-2 text-white text-xs font-bold">
              <span>{{ leftLabel() }}</span>
              <app-ui-icon [name]="leftIcon()" [size]="18" />
            </div>
          }
        </div>
      }

      <!-- Foreground draggable content -->
      <div
        class="relative transition-transform"
        [style.transitionDuration]="isDragging() ? '0ms' : '220ms'"
        [style.transform]="'translateX(' + offsetX() + 'px)'"
        (touchstart)="onTouchStart($event)"
        (touchmove)="onTouchMove($event)"
        (touchend)="onTouchEnd()"
        (touchcancel)="onTouchCancel()"
      >
        <ng-content />
      </div>
    </div>
  `
})
export class UiSwipeCard {
  canSwipeRight = input<boolean>(true);
  canSwipeLeft = input<boolean>(true);
  rightLabel = input<string>('WhatsApp');
  rightIcon = input<UiIconName>('message-circle');
  leftLabel = input<string>('Editar');
  leftIcon = input<UiIconName>('pencil');

  swipeRight = output<void>();
  swipeLeft = output<void>();

  offsetX = signal(0);
  isDragging = signal(false);

  private startX = 0;
  private startY = 0;
  private lockedAxis: 'none' | 'x' | 'y' = 'none';

  onTouchStart(e: TouchEvent) {
    if (e.touches.length !== 1) return;
    this.startX = e.touches[0].clientX;
    this.startY = e.touches[0].clientY;
    this.lockedAxis = 'none';
    this.isDragging.set(true);
  }

  onTouchMove(e: TouchEvent) {
    if (!this.isDragging() || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - this.startX;
    const dy = e.touches[0].clientY - this.startY;

    if (this.lockedAxis === 'none') {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      this.lockedAxis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
    }

    if (this.lockedAxis === 'y') {
      return;
    }

    if (dx > 0 && !this.canSwipeRight()) return;
    if (dx < 0 && !this.canSwipeLeft()) return;

    const clamped = Math.max(-108, Math.min(108, dx));
    this.offsetX.set(clamped);
  }

  onTouchEnd() {
    if (!this.isDragging()) return;
    const finalOffset = this.offsetX();
    this.isDragging.set(false);
    this.offsetX.set(0);
    this.lockedAxis = 'none';

    if (finalOffset >= 64 && this.canSwipeRight()) {
      this.swipeRight.emit();
    } else if (finalOffset <= -64 && this.canSwipeLeft()) {
      this.swipeLeft.emit();
    }
  }

  onTouchCancel() {
    this.isDragging.set(false);
    this.offsetX.set(0);
    this.lockedAxis = 'none';
  }
}
