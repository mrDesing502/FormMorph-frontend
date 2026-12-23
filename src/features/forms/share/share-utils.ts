export const publicLink = (slug: string) => `${location.origin}/f/${encodeURIComponent(slug)}`;

export const whatsappMessage = (title: string, link: string) =>
  `Hola, ¿me ayudas respondiendo este formulario? ${title}\n${link}`;

export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

export function qrFileName(title: string, extension: 'png' | 'svg') {
  const base = title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '');
  return `qr-${base || 'formulario'}.${extension}`;
}

export const hasClosed = (closesAt: string | null, now = Date.now()) =>
  closesAt !== null && Date.parse(closesAt) <= now;
