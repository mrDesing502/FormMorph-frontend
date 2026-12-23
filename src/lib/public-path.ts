const PUBLIC_FORM = /^\/f\/([^/]+)\/?$/i;

/** `slug` de `/f/:slug`, o `null` si la ruta es de la aplicación. */
export function publicSlug(pathname: string): string | null {
  const slug = PUBLIC_FORM.exec(pathname)?.[1];
  if (slug === undefined) return null;
  try {
    return decodeURIComponent(slug);
  } catch {
    // URI mal formada: se manda tal cual y la API responde que no existe.
    return slug;
  }
}
