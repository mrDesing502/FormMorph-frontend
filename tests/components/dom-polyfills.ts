/** Lo que jsdom no trae y Radix usa. */
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

export function installDomPolyfills(): void {
  globalThis.ResizeObserver ??= ResizeObserverStub;
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
}
