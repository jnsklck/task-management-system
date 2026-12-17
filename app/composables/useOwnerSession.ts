export function useOwnerSession() {
  const signedIn = ref<boolean>()
  const signOuts = new BroadcastChannel('productivitypad-sign-out')
  let pending: AbortController | undefined
  let expiryTimer: number | undefined

  function clearSession() {
    pending?.abort()
    window.clearTimeout(expiryTimer)
    signedIn.value = false
  }

  function expireAt(deadline: number) {
    window.clearTimeout(expiryTimer)
    const remaining = deadline - Date.now()
    if (!(remaining > 0)) return clearSession()
    // A 90-day timeout would overflow the browser's signed 32-bit timer.
    expiryTimer = window.setTimeout(() => expireAt(deadline), Math.min(remaining, 86400000))
  }

  async function checkSession() {
    pending?.abort()
    pending = new AbortController()
    const { signal } = pending
    const owner = await $fetch('/api/owner', { signal }).catch(() => null)
    if (signal.aborted) return
    if (owner?.id !== 'owner') return clearSession()
    signedIn.value = true
    expireAt(Date.parse(owner.expiresAt))
  }

  async function revokeSession() {
    await $fetch('/api/auth/sign-out', { method: 'POST', body: {} })
    clearSession()
    signOuts.postMessage('sign-out')
  }

  function recheckWhenVisible() {
    if (!document.hidden && signedIn.value) checkSession()
  }

  signOuts.onmessage = clearSession
  onMounted(() => {
    document.addEventListener('visibilitychange', recheckWhenVisible)
    checkSession()
  })
  onUnmounted(() => {
    document.removeEventListener('visibilitychange', recheckWhenVisible)
    signOuts.close()
    clearSession()
  })

  return { signedIn, checkSession, revokeSession }
}
