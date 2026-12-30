import { clave, limpiar, modalidadDe, ordenar, type Modalidad } from './comun';
import type { Fila, Prueba } from './esquema';

/* Formato de cronometrajeinstantaneo.com: no es una API oficial y puede cambiar sin aviso. */
export function adaptar(json: any, etapa: 'cri' | 'maraton', modalidades: Modalidad[]): Prueba[] {
  if (!Array.isArray(json?.carreras)) throw new Error('Formato no reconocido');
  const grupos = new Map<string, { vueltas: number; filas: Fila[] }>();

  for (const carrera of json.carreras) {
    for (const p of carrera.participantes ?? []) {
      const datos = p.participante ?? {};
      const categoria = limpiar(datos.categoria);
      const id = etapa === 'cri' ? 'cri' : (modalidadDe(categoria, modalidades) ?? limpiar(carrera.nombre));
      const vueltas = Object.values<any>(carrera.etapas ?? {})[0]?.vueltas || 1;
      const tiempos = Object.entries<any>(p.tiempos ?? {}).sort(([a], [b]) => a.localeCompare(b));
      const marca = clave(p.estado_carrera || datos.estado_carrera);
      const segundos = Number(p.llegada_ordenada?.totalensegundos) || 0;
      const completas = (p.llegada_ordenada?.etapas_terminadas ?? 0) >= vueltas;
      const estado = marca === 'DNS' || marca === 'DNF' || marca === 'DSQ' ? marca
        : segundos > 0 && completas ? 'FIN' : 'EN_CARRERA';

      const grupo: { vueltas: number; filas: Fila[] } = grupos.get(id) ?? { vueltas, filas: [] };
      grupo.filas.push({
        dorsal: Number.isInteger(p.idparticipante) ? p.idparticipante : null,
        nombre: limpiar(`${datos.nombre ?? ''} ${datos.apellido ?? ''}`),
        categoria,
        genero: datos.sexo === 'masculino' ? 'M' : datos.sexo === 'femenino' ? 'F' : null,
        equipo: limpiar(datos.equipo_dato),
        localidad: limpiar(datos.localidad),
        estado,
        posGeneral: null,
        posCategoria: null,
        vueltasMs: tiempos.map(([, t]) => Math.round(t.tiempoensegundos * 1000)),
        totalMs: estado === 'FIN' ? Math.round(segundos * 1000) : null,
      });
      grupos.set(id, grupo);
    }
  }
  return [...grupos].map(([modalidadId, g]) => ({ modalidadId, vueltas: g.vueltas, resultados: ordenar(g.filas) }));
}
