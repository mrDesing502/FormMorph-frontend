export const formPath = (id: string, section: 'analisis' | 'respuestas' | 'editar') =>
  `/app/formularios/${encodeURIComponent(id)}/${section}`;
