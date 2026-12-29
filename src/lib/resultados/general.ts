import type { Fila, FilaGeneral, Prueba } from './esquema';

type Parcial = Omit<FilaGeneral, 'posGeneral' | 'posCategoria'>;

/** Posiciones con empates: 1, 2, 2, 4. Recibe los totales ya ordenados. */
function posiciones(totales: number[]): number[] {
  return totales.map((total) => totales.indexOf(total) + 1);
}

/**
 * General = CRI + maratón, cruzando por dorsal. Solo entran quienes terminaron ambas fases.
 * La modalidad y la categoría se toman del maratón.
 */
export function calcularGeneral(cri: Prueba[], maraton: Prueba[]) {
  const tiemposCri = new Map<number, number>();
  for (const fila of cri.flatMap((p) => p.resultados)) {
    if (fila.dorsal !== null && fila.estado === 'FIN' && fila.totalMs !== null) {
      tiemposCri.set(fila.dorsal, fila.totalMs);
    }
  }

  return maraton.map(({ modalidadId, resultados }) => {
    const ordenadas: Parcial[] = resultados
      .flatMap((f: Fila) => {
        const criMs = f.dorsal === null ? undefined : tiemposCri.get(f.dorsal);
        if (f.dorsal === null || criMs === undefined || f.estado !== 'FIN' || f.totalMs === null) {
          return [];
        }
        const { dorsal, nombre, categoria, genero, equipo, totalMs: maratonMs } = f;
        return [{ dorsal, nombre, categoria, genero, equipo, criMs, maratonMs, totalMs: criMs + maratonMs }];
      })
      .sort((a, b) => a.totalMs - b.totalMs);

    const absolutas = posiciones(ordenadas.map((f) => f.totalMs));

    return {
      modalidadId,
      resultados: ordenadas.map((fila, i): FilaGeneral => {
        const rivales = ordenadas.filter((f) => f.categoria === fila.categoria);
        return {
          ...fila,
          posGeneral: absolutas[i],
          posCategoria: rivales.findIndex((f) => f.totalMs === fila.totalMs) + 1,
        };
      }),
    };
  });
}
