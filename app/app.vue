<script setup lang="ts">
import { de } from '@nuxt/ui/locale'
</script>

<template>
  <UApp :locale="de">
    <div class="min-h-dvh text-highlighted sm:grid sm:grid-cols-[256px_1fr]">
      <aside class="border-b border-default bg-muted sm:border-r sm:border-b-0">
        <header class="flex h-14 items-center gap-2.5 px-4">
          <UIcon name="i-lucide-notebook-pen" class="size-6" />
          <div>
            <h1 class="text-[15px] leading-5 font-semibold">ProductivityPad</h1>
            <p class="text-xs text-muted">Getting Things Done</p>
          </div>
        </header>
        <div class="mx-2 hidden items-center gap-2.5 rounded-lg bg-elevated px-3 py-2 text-sm font-medium shadow-xs sm:flex">
          <UIcon name="i-lucide-inbox" class="size-4" />
          Eingang
          <span class="ml-auto font-mono text-xs">0</span>
        </div>
      </aside>
      <main class="px-4 py-6 sm:px-6 sm:pt-16">
        <h2 class="text-[22px] leading-7 font-semibold">Eingang</h2>
        <p class="mb-4 text-[13px] text-toned">Alles erfassen und dann den nächsten Schritt klären.</p>
        <UEmpty icon="i-lucide-inbox" title="Eingang leer · alles geklärt" variant="subtle" />
      </main>
    </div>
  </UApp>
</template>
