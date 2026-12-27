import '@testing-library/jest-dom/vitest'

// jsdom n'implémente pas ResizeObserver ; nécessaire pour recharts (ResponsiveContainer).
if (!('ResizeObserver' in window)) {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  // @ts-expect-error -- stub minimal suffisant pour les tests
  window.ResizeObserver = ResizeObserverStub
}

// jsdom n'implémente pas URL.createObjectURL/revokeObjectURL ; nécessaire pour les
// téléchargements (lib/download.ts) et la vidéo annotée (lib/use-annotated-video.ts).
if (!URL.createObjectURL) {
  URL.createObjectURL = () => 'blob:mock-url'
}
if (!URL.revokeObjectURL) {
  URL.revokeObjectURL = () => {}
}

// jsdom n'implémente pas matchMedia ; nécessaire pour ThemeProvider (prefers-color-scheme).
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList
}
