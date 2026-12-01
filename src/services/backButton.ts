import { App as CapacitorApp } from '@capacitor/app'

/**
 * Android's back button (or back gesture). Once Para Po listens for it,
 * Android no longer handles it, so the app decides: close whatever is open,
 * or, with nothing open, send Para Po to the background like Home would.
 * It never ends a trip.
 */
export type BackButton = {
  subscribe(handler: () => void): () => void
  /** Background the app, keeping it (and the trip) running. */
  minimize(): void
}

export const NO_BACK_BUTTON: BackButton = {
  subscribe: () => () => {},
  minimize: () => {},
}

export function createBackButton(): BackButton {
  return {
    subscribe(handler) {
      const listener = CapacitorApp.addListener('backButton', handler)
      return () => {
        void listener.then((l) => l.remove())
      }
    },
    minimize() {
      void CapacitorApp.minimizeApp().catch(() => {})
    },
  }
}
