import { z } from 'astro/zod';

const ms = z.number().int().nonnegative();
const posicion = z.number().int().positive().nullable();

export const filaSchema = z.object({
  dorsal: z.number().int().positive().nullable(),
  nombre: z.string().min(1),
  categoria: z.string(),
  genero: z.enum(['M', 'F']).nullable(),
  equipo: z.string().default(''),
  localidad: z.string().default(''),
  estado: z.enum(['FIN', 'DNS', 'DNF', 'DSQ', 'EN_CARRERA']),
  posGeneral: posicion,
  posCategoria: posicion,
  vueltasMs: z.array(ms),
  totalMs: ms.nullable(),
});

export const pruebaSchema = z.object({
  modalidadId: z.string().min(1),
  vueltas: z.number().int().positive(),
  resultados: z.array(filaSchema),
});

export const filaGeneralSchema = z.object({
  dorsal: z.number().int().positive(),
  nombre: z.string().min(1),
  categoria: z.string(),
  genero: z.enum(['M', 'F']).nullable(),
  equipo: z.string(),
  criMs: ms,
  maratonMs: ms,
  totalMs: ms,
  posGeneral: z.number().int().positive(),
  posCategoria: z.number().int().positive(),
});

export const resultadosSchema = z
  .object({
    version: z.literal(1),
    edicion: z.number().int(),
    estado: z.enum(['provisional', 'oficial']),
    fuente: z.enum(['excel', 'cronometrajeinstantaneo']),
    generado: z.string(),
    etapas: z.object({
      cri: z.array(pruebaSchema),
      maraton: z.array(pruebaSchema),
    }),
    // La general se calcula por modalidad: no se comparan distancias distintas.
    general: z.array(
      z.object({ modalidadId: z.string(), resultados: z.array(filaGeneralSchema) }),
    ),
  })
  .superRefine((data, ctx) => {
    for (const etapa of ['cri', 'maraton'] as const) {
      const vistos = new Set<number>();
      for (const fila of data.etapas[etapa].flatMap((p) => p.resultados)) {
        if (fila.dorsal === null) continue;
        if (vistos.has(fila.dorsal)) {
          ctx.addIssue({ code: 'custom', message: `Dorsal ${fila.dorsal} repetido en ${etapa}` });
        }
        vistos.add(fila.dorsal);
      }
    }
  });

export type Fila = z.infer<typeof filaSchema>;
export type FilaGeneral = z.infer<typeof filaGeneralSchema>;
export type Prueba = z.infer<typeof pruebaSchema>;
export type Resultados = z.infer<typeof resultadosSchema>;
