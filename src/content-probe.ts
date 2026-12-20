// This flag lives in the extension's isolated world and is safe to set again.
Object.defineProperty(globalThis, '__ai2pdfProbeReady', { value: true, configurable: true })
