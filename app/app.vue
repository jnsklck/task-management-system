<script setup lang="ts">
import { passkeyClient } from '@better-auth/passkey/client'
import { createAuthClient } from 'better-auth/client'
import { de } from '@nuxt/ui/locale'

const signedIn = ref<boolean>()
const enrolling = ref(false)
const code = ref('')
const error = ref('')
const busy = ref(false)

async function checkSession() {
  const owner = await $fetch('/api/owner').catch(() => null)
  signedIn.value = owner?.id === 'owner'
}

const signOuts = new BroadcastChannel('productivitypad-sign-out')
signOuts.onmessage = () => { signedIn.value = false }

function recheckWhenVisible() {
  if (!document.hidden && signedIn.value && !busy.value) checkSession()
}

onMounted(() => {
  document.addEventListener('visibilitychange', recheckWhenVisible)
  checkSession()
})
onUnmounted(() => {
  document.removeEventListener('visibilitychange', recheckWhenVisible)
  signOuts.close()
})

async function signIn() {
  busy.value = true
  error.value = ''
  try {
    const client = createAuthClient({
      plugins: [passkeyClient()],
      fetchOptions: enrolling.value ? { headers: { 'x-enrollment-code': code.value.trim() } } : {},
    })
    const result = enrolling.value
      ? await client.passkey.addPasskey({ createSession: true })
      : await client.signIn.passkey()
    if (result.error) throw result.error
    await checkSession()
    if (!signedIn.value) throw new Error('No session')
    enrolling.value = false
  } catch {
    error.value = enrolling.value
      ? 'Einrichtung fehlgeschlagen. Prüfe den Code und versuche es erneut.'
      : 'Anmeldung fehlgeschlagen. Versuche es erneut.'
  } finally {
    code.value = ''
    busy.value = false
  }
}

async function signOut() {
  error.value = ''
  busy.value = true
  try {
    await $fetch('/api/auth/sign-out', { method: 'POST', body: {} })
    signedIn.value = false
    signOuts.postMessage('sign-out')
  } catch {
    error.value = 'Abmeldung fehlgeschlagen. Versuche es erneut.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UApp :locale="de">
    <main v-if="signedIn === false" class="grid min-h-dvh place-items-center px-6">
      <section class="w-full max-w-xs text-center">
        <UIcon name="i-lucide-notebook-pen" class="size-9 text-highlighted" />
        <h1 class="mt-3 mb-8 text-2xl font-semibold text-highlighted">ProductivityPad</h1>
        <form v-if="enrolling" class="space-y-4" @submit.prevent="signIn">
          <UFormField label="Einrichtungscode" class="text-left">
            <UInput v-model="code" type="password" autocomplete="off" required class="w-full" size="lg" />
          </UFormField>
          <UButton type="submit" block size="lg" color="neutral" icon="i-lucide-key-round" :loading="busy">
            Passkey erstellen
          </UButton>
        </form>
        <UButton v-else block size="lg" color="neutral" icon="i-lucide-fingerprint" :loading="busy" @click="signIn">
          Mit Passkey anmelden
        </UButton>
        <UButton class="mt-3" variant="link" color="neutral" :disabled="busy"
          @click="enrolling = !enrolling; code = ''; error = ''">
          {{ enrolling ? 'Zurück zur Anmeldung' : 'Erste Einrichtung' }}
        </UButton>
        <p v-if="error" role="alert" class="mt-3 text-sm text-error">{{ error }}</p>
      </section>
    </main>
    <div v-else-if="signedIn" class="min-h-dvh text-highlighted sm:grid sm:grid-cols-[256px_1fr]">
      <aside class="border-b border-default bg-muted sm:border-r sm:border-b-0">
        <header class="flex h-14 items-center gap-2.5 px-4">
          <UIcon name="i-lucide-notebook-pen" class="size-6" />
          <div>
            <h1 class="text-[15px] leading-5 font-semibold">ProductivityPad</h1>
            <p class="text-xs text-muted">Getting Things Done</p>
          </div>
          <UButton class="ml-auto" variant="ghost" color="neutral" size="sm" icon="i-lucide-log-out"
            aria-label="Abmelden" title="Abmelden" :loading="busy" @click="signOut" />
        </header>
        <p v-if="error" role="alert" class="px-4 pb-2 text-sm text-error">{{ error }}</p>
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
