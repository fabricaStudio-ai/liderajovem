import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiLogo } from './ui-logo';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ui-skeleton',
  imports: [UiLogo],
  template: `
    <div
      class="min-h-screen bg-[#F6F7FB] dark:bg-[#0A0F1E] text-slate-900 dark:text-white flex flex-col items-center justify-center p-6 relative overflow-hidden transition-colors duration-200"
      role="status"
      aria-label="Carregando CuidaJovem"
    >
      <!-- Ambient Aurora Glows (light & dark compatible) -->
      <div class="pointer-events-none absolute -top-28 -left-24 w-96 h-96 rounded-full bg-[#6D5DFB]/20 dark:bg-[#6D5DFB]/25 blur-3xl"></div>
      <div class="pointer-events-none absolute -bottom-28 -right-24 w-96 h-96 rounded-full bg-[#3B82F6]/20 dark:bg-[#3B82F6]/25 blur-3xl"></div>
      <div class="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-pink-500/10 dark:bg-pink-500/15 blur-3xl"></div>

      <div class="relative z-10 flex flex-col items-center text-center space-y-5">
        <app-ui-logo
          variant="full"
          [size]="68"
          textSize="2xl"
          badge="soft"
          [stacked]="true"
          [pulse]="true"
        />

        <p class="text-sm font-medium text-slate-500 dark:text-slate-300 tracking-wide">
          Cuidar de quem cuida.
        </p>

        <div class="w-36 h-1.5 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden mt-2">
          <div class="h-full w-full lj-shimmer rounded-full"></div>
        </div>
      </div>
    </div>
  `
})
export class UiSkeleton {}
