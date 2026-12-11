import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: number;
  text: string;
  type: ToastType;
  actionLabel?: string;
  onAction?: () => void;
}

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  toast = signal<ToastMessage | null>(null);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private seq = 0;

  show(
    text: string,
    type: ToastType = 'success',
    durationMs = 3400,
    action?: { label: string; onAction: () => void }
  ) {
    this.seq += 1;
    const id = this.seq;
    this.toast.set({
      id,
      text,
      type,
      actionLabel: action?.label,
      onAction: action?.onAction
    });
    if (this.timer) {
      clearTimeout(this.timer);
    }
    this.timer = setTimeout(() => {
      if (this.toast()?.id === id) {
        this.toast.set(null);
      }
    }, durationMs);
  }

  showWithUndo(text: string, onUndo: () => void, type: ToastType = 'info', durationMs = 5000) {
    this.show(text, type, durationMs, {
      label: 'Desfazer',
      onAction: onUndo
    });
  }

  success(text: string) {
    this.show(text, 'success');
  }

  error(text: string) {
    this.show(text, 'error', 4600);
  }

  warning(text: string) {
    this.show(text, 'warning', 4000);
  }

  info(text: string) {
    this.show(text, 'info');
  }

  clear() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.toast.set(null);
  }
}
