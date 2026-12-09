import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ui-skeleton',
  template: `
    <div class="min-h-screen bg-[#F6F7FB] dark:bg-[#0A0F1E] p-4 sm:p-6">
      <div class="max-w-5xl mx-auto space-y-5 pt-2">
        <!-- Top header skeleton -->
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-2xl lj-shimmer"></div>
            <div class="space-y-2">
              <div class="w-28 h-4 rounded-lg lj-shimmer"></div>
              <div class="w-20 h-3 rounded-lg lj-shimmer"></div>
            </div>
          </div>
          <div class="w-10 h-10 rounded-2xl lj-shimmer"></div>
        </div>

        <!-- Aurora hero skeleton -->
        <div class="h-44 rounded-3xl lj-shimmer"></div>

        <!-- Bento grid skeleton -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          <div class="col-span-2 h-36 rounded-3xl lj-shimmer"></div>
          <div class="h-36 rounded-3xl lj-shimmer"></div>
          <div class="h-36 rounded-3xl lj-shimmer"></div>
          <div class="col-span-2 h-32 rounded-3xl lj-shimmer"></div>
          <div class="col-span-2 h-32 rounded-3xl lj-shimmer"></div>
        </div>

        <!-- List cards skeleton -->
        <div class="space-y-3">
          <div class="h-20 rounded-3xl lj-shimmer"></div>
          <div class="h-20 rounded-3xl lj-shimmer"></div>
        </div>
      </div>
    </div>
  `
})
export class UiSkeleton {}
