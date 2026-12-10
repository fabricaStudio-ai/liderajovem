import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

let nextLogoInstanceId = 0;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ui-logo',
  template: `
    <div
      class="inline-flex items-center select-none"
      [class]="containerClass()"
    >
      <div
        class="relative inline-flex items-center justify-center shrink-0 transition-transform duration-300"
        [class]="iconWrapperClass()"
        [style.width.px]="badgeBoxSize()"
        [style.height.px]="badgeBoxSize()"
      >
        <svg
          [attr.width]="iconSize()"
          [attr.height]="iconSize()"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="CuidaJovem"
          class="block overflow-visible"
        >
          <defs>
            <linearGradient [attr.id]="heartGradId" x1="10" y1="10" x2="54" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#6D5DFB" />
              <stop offset="55%" stop-color="#5372FA" />
              <stop offset="100%" stop-color="#3B82F6" />
            </linearGradient>
            <linearGradient [attr.id]="embraceGradId" x1="20" y1="26" x2="52" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.28" />
              <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
            </linearGradient>
            <linearGradient [attr.id]="flameGradId" x1="32" y1="16" x2="32" y2="45" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#FDE047" />
              <stop offset="48%" stop-color="#E8B84A" />
              <stop offset="100%" stop-color="#D99B26" />
            </linearGradient>
          </defs>

          <!-- Coração estilizado abraçando -->
          <path
            d="M32 56.5C32 56.5 7 41.8 7 23.6C7 14.2 14.5 8.5 22.8 8.5C27.9 8.5 31.2 11.4 32 14.3C32.8 11.4 36.1 8.5 41.2 8.5C49.5 8.5 57 14.2 57 23.6C57 41.8 32 56.5 32 56.5Z"
            [attr.fill]="'url(#' + heartGradId + ')'"
          />

          <!-- Curva de abraço envolvente no coração -->
          <path
            d="M41.2 8.5C49.5 8.5 57 14.2 57 23.6C57 41.8 32 56.5 32 56.5C32 56.5 45.2 44.6 47.4 28.4C48.7 19.2 44.2 13.6 38.4 11.4C39.2 9.8 40.1 8.5 41.2 8.5Z"
            [attr.fill]="'url(#' + embraceGradId + ')'"
          />
          <path
            d="M17.2 28.2C18.1 37.8 24.8 44.9 32 48.8C39.2 44.9 45.9 37.8 46.8 28.2"
            stroke="rgba(255,255,255,0.28)"
            stroke-width="2.2"
            stroke-linecap="round"
          />

          <!-- Pequena chama dourada acolhida no centro -->
          <path
            d="M32.6 17.5C32.6 17.5 41.4 25.8 41.4 33.8C41.4 39.4 37.2 43.6 32 43.6C26.8 43.6 22.6 39.4 22.6 33.8C22.6 29.6 25 26 27.3 23.5C27.1 25.8 28.3 27.3 29.7 27.3C29.3 23.5 31.3 19.9 32.6 17.5Z"
            [attr.fill]="'url(#' + flameGradId + ')'"
          />

          <!-- Núcleo luminoso da chama -->
          <path
            d="M32.1 28.2C32.1 28.2 35.9 32.1 35.9 35.5C35.9 38.1 34.2 40 32 40C29.8 40 28.1 38.1 28.1 35.5C28.1 32.6 30.5 30 32.1 28.2Z"
            fill="#FFFBEB"
            fill-opacity="0.92"
          />
        </svg>
      </div>

      @if (variant() === 'full') {
        <span
          class="font-display tracking-tight leading-none whitespace-nowrap"
          [class]="wordmarkClass()"
        >
          <span class="font-normal">Cuida</span><span class="font-extrabold">Jovem</span>
        </span>
      }
    </div>
  `
})
export class UiLogo {
  variant = input<'icon' | 'full'>('full');
  size = input<number>(36);
  textSize = input<'sm' | 'md' | 'lg' | 'xl' | '2xl'>('md');
  tone = input<'auto' | 'light' | 'dark'>('auto');
  badge = input<'none' | 'soft' | 'aurora'>('none');
  stacked = input<boolean>(false);
  pulse = input<boolean>(false);

  private readonly uid = ++nextLogoInstanceId;
  readonly heartGradId = `cjHeartGrad_${this.uid}`;
  readonly embraceGradId = `cjEmbraceGrad_${this.uid}`;
  readonly flameGradId = `cjFlameGrad_${this.uid}`;

  iconSize = computed(() => this.size());

  badgeBoxSize = computed(() => {
    const s = this.size();
    return this.badge() === 'none' ? s : Math.round(s * 1.48);
  });

  containerClass = computed(() => {
    const layout = this.stacked()
      ? 'flex-col justify-center text-center gap-3'
      : 'flex-row gap-2.5';
    const anim = this.pulse() ? 'cj-logo-pulse' : '';
    return `${layout} ${anim}`.trim();
  });

  iconWrapperClass = computed(() => {
    switch (this.badge()) {
      case 'aurora':
        return 'rounded-2xl bg-white/95 dark:bg-[#131A2E]/90 backdrop-blur-md border border-white/50 dark:border-white/15 shadow-[0_12px_30px_rgba(10,15,30,0.28)]';
      case 'soft':
        return 'rounded-2xl bg-[#6D5DFB]/10 dark:bg-white/[0.06] border border-[#6D5DFB]/15 dark:border-white/10 shadow-xs';
      default:
        return '';
    }
  });

  wordmarkClass = computed(() => {
    let sizeCls = 'text-lg';
    switch (this.textSize()) {
      case 'sm':
        sizeCls = 'text-base';
        break;
      case 'md':
        sizeCls = 'text-lg sm:text-xl';
        break;
      case 'lg':
        sizeCls = 'text-2xl';
        break;
      case 'xl':
        sizeCls = 'text-3xl';
        break;
      case '2xl':
        sizeCls = 'text-3xl sm:text-4xl';
        break;
    }

    let colorCls = 'text-slate-900 dark:text-white';
    if (this.tone() === 'light') {
      colorCls = 'text-white';
    } else if (this.tone() === 'dark') {
      colorCls = 'text-slate-900';
    }

    return `${sizeCls} ${colorCls}`;
  });
}
