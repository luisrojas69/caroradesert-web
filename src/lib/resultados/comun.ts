import type { Fila } from './esquema';

export interface Modalidad { id: string; nombre: string; categorias: string[] }

export const limpiar = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim();
export const clave = (s: unknown) => limpiar(s).normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();

export function modalidadDe(categoria: string, modalidades: Modalidad[]): string | undefined {
  return modalidades.find((m) => m.categorias.some((c) => clave(c) === clave(categoria)))?.id;
}

/** Ordena por tiempo y completa la posición general (y la de categoría si no viene de la fuente). */
export function ordenar(filas: Fila[]): Fila[] {
  const fin = filas.filter((f) => f.estado === 'FIN' && f.totalMs !== null).sort((a, b) => a.totalMs! - b.totalMs!);
  fin.forEach((f) => {
    f.posGeneral = fin.findIndex((o) => o.totalMs === f.totalMs) + 1;
    f.posCategoria ??= fin.filter((o) => o.categoria === f.categoria).findIndex((o) => o.totalMs === f.totalMs) + 1;
  });
  return [...fin, ...filas.filter((f) => !fin.includes(f))];
}
