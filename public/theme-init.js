// Se ejecuta antes del primer pintado para que el tema no parpadee.
// Archivo externo (no inline) para poder usar CSP. Misma lógica que src/lib/theme.ts.
(function () {
  var preference = null;
  try {
    preference = window.localStorage.getItem('formmorph:theme');
  } catch {
    // Sin acceso al almacenamiento: se sigue el tema del sistema.
  }
  var dark =
    preference === 'dark' ||
    (preference !== 'light' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);
  var root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
})();
