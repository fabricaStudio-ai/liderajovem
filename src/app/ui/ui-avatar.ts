import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';
export type AvatarTone = 'indigo' | 'gold' | 'emerald' | 'amber' | 'rose' | 'cyan' | 'orange' | 'pink' | 'teal' | 'slate';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ui-avatar',
  template: `
    <div [class]="ringWrapperClass()">
      @if (src() && !imgError()) {
        <img
          [src]="src()!"
          [alt]="name()"
          referrerpolicy="no-referrer"
          (error)="imgError.set(true)"
          [class]="innerImgClass()"
        />
      } @else {
        <div [class]="innerInitialsClass()">
          {{ initials() }}
        </div>
      }
    </div>
  `,
  host: {
    class: 'inline-flex shrink-0'
  }
})
export class UiAvatar {
  name = input.required<string>();
  src = input<string | undefined | null>(null);
  size = input<AvatarSize>('md');
  tone = input<AvatarTone>('indigo');
  ring = input<boolean>(true);

  imgError = signal(false);

  initials = computed(() => {
    const raw = (this.name() || '').trim();
    if (!raw) return 'LJ';
    const parts = raw.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return raw.slice(0, 2).toUpperCase();
  });

  ringWrapperClass = computed(() => {
    const pad = this.ring() ? 'p-[2px]' : '';
    const grad = !this.ring()
      ? ''
      : this.tone() === 'gold'
        ? 'bg-gradient-to-tr from-[#E8B84A] via-amber-300 to-[#6D5DFB]'
        : this.tone() === 'emerald'
          ? 'bg-gradient-to-tr from-[#22C55E] to-[#10B981]'
          : this.tone() === 'amber'
            ? 'bg-gradient-to-tr from-[#F59E0B] to-[#E8B84A]'
            : this.tone() === 'rose'
              ? 'bg-gradient-to-tr from-[#EF4444] to-[#F43F5E]'
              : this.tone() === 'pink'
                ? 'bg-gradient-to-tr from-[#EC4899] to-[#6D5DFB]'
                : this.tone() === 'teal'
                  ? 'bg-gradient-to-tr from-[#14B8A6] to-[#3B82F6]'
                  : 'bg-gradient-to-tr from-[#6D5DFB] via-[#3B82F6] to-[#E8B84A]';
    return `rounded-full ${pad} ${grad} inline-flex items-center justify-center`;
  });

  private sizeDim = computed(() => {
    switch (this.size()) {
      case 'sm': return 'w-9 h-9 text-xs';
      case 'md': return 'w-11 h-11 text-sm';
      case 'lg': return 'w-12 h-12 text-base';
      case 'xl': return 'w-14 h-14 text-lg';
    }
  });

  innerImgClass = computed(() => {
    return `${this.sizeDim()} rounded-full object-cover bg-white dark:bg-[#131A2E] ring-2 ring-white dark:ring-[#131A2E]`;
  });

  innerInitialsClass = computed(() => {
    let toneCls = 'bg-indigo-50 dark:bg-[#1B2542] text-[#6D5DFB] dark:text-indigo-300';
    switch (this.tone()) {
      case 'gold':
        toneCls = 'bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-[#E8B84A]';
        break;
      case 'emerald':
        toneCls = 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300';
        break;
      case 'amber':
        toneCls = 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300';
        break;
      case 'rose':
        toneCls = 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300';
        break;
      case 'cyan':
        toneCls = 'bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300';
        break;
      case 'orange':
        toneCls = 'bg-orange-50 dark:bg-orange-950/70 text-orange-700 dark:text-orange-300';
        break;
      case 'pink':
        toneCls = 'bg-pink-50 dark:bg-pink-950/70 text-pink-700 dark:text-pink-300';
        break;
      case 'teal':
        toneCls = 'bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300';
        break;
      case 'slate':
        toneCls = 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200';
        break;
    }
    const borderRing = this.ring() ? 'ring-2 ring-white dark:ring-[#131A2E]' : '';
    return `${this.sizeDim()} rounded-full font-display font-bold flex items-center justify-center ${toneCls} ${borderRing}`;
  });
}
