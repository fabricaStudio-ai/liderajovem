import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiButton } from './ui-button';
import { UiIconName } from './ui-icon';

export type EmptyVariant = 'youth' | 'attendance' | 'finance' | 'orders' | 'team' | 'dynamics' | 'birthdays';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ui-empty-state',
  imports: [UiButton],
  template: `
    <div class="lj-card px-6 py-10 text-center space-y-4">
      <div class="w-24 h-24 mx-auto flex items-center justify-center">
        @switch (variant()) {
          @case ('youth') {
            <svg viewBox="0 0 96 96" class="w-24 h-24" fill="none" aria-hidden="true">
              <circle cx="48" cy="48" r="42" class="fill-[#6D5DFB]/10 dark:fill-[#6D5DFB]/15" />
              <circle cx="38" cy="39" r="10" stroke="#6D5DFB" stroke-width="2.2" />
              <path d="M22 65c2-9 9-14 16-14s14 5 16 14" stroke="#6D5DFB" stroke-width="2.2" stroke-linecap="round" />
              <circle cx="62" cy="41" r="7.5" stroke="#3B82F6" stroke-width="2.2" />
              <path d="M55 64c2-6.5 6.5-10 12-10 4 0 7.5 2 9.5 6" stroke="#3B82F6" stroke-width="2.2" stroke-linecap="round" />
            </svg>
          }
          @case ('attendance') {
            <svg viewBox="0 0 96 96" class="w-24 h-24" fill="none" aria-hidden="true">
              <circle cx="48" cy="48" r="42" class="fill-sky-500/10" />
              <rect x="27" y="23" width="42" height="52" rx="10" stroke="#0EA5E9" stroke-width="2.2" />
              <rect x="38" y="18" width="20" height="9" rx="4.5" stroke="#0EA5E9" stroke-width="2.2" class="fill-white dark:fill-[#131A2E]" />
              <path d="M36 45l6 6 16-15" stroke="#22C55E" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
              <line x1="36" y1="60" x2="60" y2="60" stroke="#94A3B8" stroke-width="2.2" stroke-linecap="round" />
            </svg>
          }
          @case ('finance') {
            <svg viewBox="0 0 96 96" class="w-24 h-24" fill="none" aria-hidden="true">
              <circle cx="48" cy="48" r="42" class="fill-emerald-500/10" />
              <rect x="22" y="30" width="52" height="36" rx="10" stroke="#22C55E" stroke-width="2.2" />
              <path d="M54 44h16a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4H54a6 6 0 0 1 0-12Z" stroke="#22C55E" stroke-width="2.2" />
              <circle cx="56" cy="50" r="2.2" fill="#22C55E" />
            </svg>
          }
          @case ('orders') {
            <svg viewBox="0 0 96 96" class="w-24 h-24" fill="none" aria-hidden="true">
              <circle cx="48" cy="48" r="42" class="fill-orange-500/10" />
              <path d="M27 36h42l-4 35a6 6 0 0 1-6 5H37a6 6 0 0 1-6-5l-4-35Z" stroke="#F97316" stroke-width="2.2" stroke-linejoin="round" />
              <path d="M38 36v-4a10 10 0 0 1 20 0v4" stroke="#F97316" stroke-width="2.2" stroke-linecap="round" />
            </svg>
          }
          @case ('dynamics') {
            <svg viewBox="0 0 96 96" class="w-24 h-24" fill="none" aria-hidden="true">
              <circle cx="48" cy="48" r="42" class="fill-pink-500/10" />
              <path d="M48 22l5.5 16.5L70 44l-16.5 5.5L48 66l-5.5-16.5L26 44l16.5-5.5L48 22Z" stroke="#EC4899" stroke-width="2.2" stroke-linejoin="round" />
              <circle cx="69" cy="27" r="4" stroke="#E8B84A" stroke-width="2" />
              <circle cx="26" cy="65" r="3" stroke="#6D5DFB" stroke-width="2" />
            </svg>
          }
          @case ('birthdays') {
            <svg viewBox="0 0 96 96" class="w-24 h-24" fill="none" aria-hidden="true">
              <circle cx="48" cy="48" r="42" class="fill-amber-500/12" />
              <rect x="26" y="46" width="44" height="24" rx="7" stroke="#E8B84A" stroke-width="2.2" />
              <path d="M26 55c5 3 10-3 15 0s10-3 15 0 9-3 14 0" stroke="#E8B84A" stroke-width="2" stroke-linecap="round" />
              <line x1="48" y1="32" x2="48" y2="46" stroke="#6D5DFB" stroke-width="2.5" stroke-linecap="round" />
              <path d="M48 22c3 3.5 3.5 6.5 0 9.5-3.5-3-3-6 0-9.5Z" fill="#E8B84A" />
            </svg>
          }
          @default {
            <svg viewBox="0 0 96 96" class="w-24 h-24" fill="none" aria-hidden="true">
              <circle cx="48" cy="48" r="42" class="fill-teal-500/10" />
              <rect x="24" y="34" width="48" height="34" rx="9" stroke="#14B8A6" stroke-width="2.2" />
              <path d="M38 34v-4a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v4" stroke="#14B8A6" stroke-width="2.2" />
              <line x1="24" y1="49" x2="72" y2="49" stroke="#14B8A6" stroke-width="2" />
            </svg>
          }
        }
      </div>

      <div class="space-y-1.5 max-w-sm mx-auto">
        <h3 class="text-base font-extrabold text-slate-900 dark:text-white">{{ title() }}</h3>
        @if (description()) {
          <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{{ description() }}</p>
        }
      </div>

      @if (ctaLabel()) {
        <div class="pt-1 flex justify-center">
          <app-ui-button
            variant="primary"
            size="md"
            [icon]="ctaIcon()"
            (clicked)="ctaClick.emit()"
          >
            {{ ctaLabel() }}
          </app-ui-button>
        </div>
      }
    </div>
  `
})
export class UiEmptyState {
  variant = input<EmptyVariant>('youth');
  title = input.required<string>();
  description = input<string | null>(null);
  ctaLabel = input<string | null>(null);
  ctaIcon = input<UiIconName | null>('plus');

  ctaClick = output<void>();
}
