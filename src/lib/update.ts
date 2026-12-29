// Moves an open or resumed app to a new version by itself, without interrupting a test.
import { isMeaningLoading } from './meaning'

export function keepUpdated() {
  const sw = navigator.serviceWorker
  if (!import.meta.env.PROD || !sw) return
  const hadVersion = !!sw.controller
  let fresh = false
  const reload = () => {
    const home = !location.hash.replace(/^#\/?/, '')
    if (fresh && home && !isMeaningLoading()) location.reload()
  }
  // The very first install also changes the controller, but there is nothing old to replace.
  sw.addEventListener('controllerchange', () => { fresh = hadVersion; reload() })
  addEventListener('hashchange', reload)
  // Phones resume an app without reloading it, so look for a new version each time it is opened.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    sw.getRegistration().then((r) => r?.update()).catch(() => {})
    reload()
  })
}
