import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { resultadosSchema } from './lib/resultados/esquema';

const json = (carpeta: string) => glob({ pattern: '*.json', base: `./src/content/${carpeta}` });

// El CMS puede guardar "" en campos opcionales vacíos.
const opcional = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((v) => (v === '' || v === null ? undefined : v), schema.optional());

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD');
const url = z.string().url();
const texto = z.string().min(1);

const sitio = defineCollection({
  loader: json('sitio'),
  schema: z.object({
    nombre: texto,
    lema: z.string().default(''),
    edicionVigente: z.number().int(),
    correo: opcional(z.string().email()),
    whatsapp: opcional(z.string()),
    instagram: opcional(url),
    youtube: opcional(url),
  }),
});

/** Editable por el comité. */
const ediciones = defineCollection({
  loader: json('ediciones'),
  schema: z.object({
    titulo: texto,
    fechaCri: fecha,
    fechaMaraton: fecha,
    estadoInscripcion: z.enum(['proximamente', 'abierta', 'cerrada']),
    cierreInscripcion: opcional(fecha),
    urlInscripcion: opcional(url),
    resumen: texto,
    kit: z.array(texto).default([]),
    precios: z.array(z.object({ paquete: texto, precioUsd: z.number().positive() })),
    reglamento: opcional(z.string()),
  }),
});

/** Solo desarrollador: no se expone en el CMS. */
const tecnico = defineCollection({
  loader: json('tecnico'),
  schema: z.object({
    modalidades: z.array(z.object({ id: texto, nombre: texto, categorias: z.array(texto).default([]) })),
    rutas: z.array(
      z.object({
        id: texto,
        nombre: texto,
        etapa: z.enum(['cri', 'maraton']),
        gpx: z.string().startsWith('/gpx/'),
        version: fecha,
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      }),
    ),
    resultados: z.object({
      urlOficial: opcional(url),
      vivo: opcional(
        z.object({
          desde: z.string().datetime({ offset: true }),
          hasta: z.string().datetime({ offset: true }),
          cri: opcional(url),
          maraton: opcional(url),
        }),
      ),
    }),
  }),
});

const patrocinador = z.object({ nombre: texto, logo: texto, url: opcional(url) });

const patrocinadores = defineCollection({
  loader: json('patrocinadores'),
  schema: z.object({
    patrocinantes: z.array(patrocinador).default([]),
    colaboradores: z.array(patrocinador).default([]),
    socios: z.array(patrocinador).default([]),
  }),
});

const galerias = defineCollection({
  loader: json('galerias'),
  schema: z.object({
    albumCompleto: opcional(url),
    fotos: z.array(z.object({ imagen: texto, descripcion: texto })).default([]),
    videos: z.array(z.object({ titulo: texto, youtube: url })).default([]),
  }),
});

const resultados = defineCollection({
  loader: json('resultados'),
  schema: resultadosSchema,
});

export const collections = { sitio, ediciones, tecnico, patrocinadores, galerias, resultados };
