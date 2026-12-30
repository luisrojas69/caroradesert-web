import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import ExcelJS from 'exceljs';
import { clave, limpiar, modalidadDe, ordenar, type Modalidad } from '../src/lib/resultados/comun';
import { resultadosSchema, type Fila, type Prueba } from '../src/lib/resultados/esquema';
import { calcularGeneral } from '../src/lib/resultados/general';

const { values: a } = parseArgs({
  options: {
    edicion: { type: 'string' },
    cri: { type: 'string', multiple: true, default: [] },
    maraton: { type: 'string', multiple: true, default: [] },
    oficial: { type: 'boolean', default: false },
  },
});
if (!a.edicion || a.cri!.length + a.maraton!.length === 0) {
  throw new Error('Uso: npm run resultados -- --edicion 2027 --cri cri.xlsx [--maraton maraton.xlsx] [--oficial]');
}

const modalidades: Modalidad[] = JSON.parse(readFileSync(`src/content/tecnico/${a.edicion}.json`, 'utf8')).modalidades;

function aMs(v: unknown, donde: string): number {
  const m = /^(\d+):(\d{2}):(\d{2})(?:[.,](\d+))?$/.exec(limpiar(v));
  if (!m) throw new Error(`${donde}: tiempo no reconocido "${v}"`);
  return (+m[1] * 3600 + +m[2] * 60 + +m[3]) * 1000 + Math.round(Number(`0.${m[4] ?? 0}`) * 1000);
}

/** Formato Smart Timing: bloques por categoría, con el título en la primera columna. */
async function leer(archivo: string): Promise<Fila[]> {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.readFile(archivo);
  const filas: Fila[] = [];
  const declaradas = new Map<string, number>();
  let categoria = '';

  libro.worksheets[0].eachRow((row, n) => {
    const celda = (i: number) => limpiar(row.getCell(i).text);
    const titulo = /categor[ií]a\s+(.+?)\s*\(\d+\s+de\s+(\d+)/i.exec(celda(1));
    if (titulo) {
      categoria = titulo[1];
      declaradas.set(categoria, Number(titulo[2]));
      return;
    }
    if (!/^\d+$/.test(celda(2))) return; // encabezados y filas vacías
    const donde = `${archivo}, fila ${n}`;
    if (!categoria) throw new Error(`${donde}: participante sin categoría`);
    const total = clave(celda(7));
    const estado = total === 'DNS' || total === 'DNF' || total === 'DSQ' ? total : 'FIN';
    const genero = clave(celda(4));
    filas.push({
      dorsal: Number(celda(2)),
      nombre: celda(3),
      categoria,
      genero: genero === 'M' || genero === 'F' ? genero : null,
      localidad: celda(5),
      equipo: celda(6),
      estado,
      posGeneral: null,
      posCategoria: estado === 'FIN' ? Number(celda(1)) : null,
      vueltasMs: [],
      totalMs: estado === 'FIN' ? aMs(celda(7), donde) : null,
    });
  });

  for (const [cat, total] of declaradas) {
    const leidas = filas.filter((f) => f.categoria === cat).length;
    if (leidas !== total) throw new Error(`${archivo}: ${cat} declara ${total} participantes y se leyeron ${leidas}`);
  }
  if (!filas.length) throw new Error(`${archivo}: no se encontraron participantes`);
  return filas;
}

const leerTodos = async (archivos: string[]) => (await Promise.all(archivos.map(leer))).flat();

const filasCri = await leerTodos(a.cri!);
const filasMaraton = await leerTodos(a.maraton!);

const sinModalidad = [...new Set(filasMaraton.filter((f) => !modalidadDe(f.categoria, modalidades)).map((f) => f.categoria))];
if (sinModalidad.length) {
  throw new Error(`Categorías sin modalidad en tecnico/${a.edicion}.json: ${sinModalidad.join(', ')}`);
}

const cri: Prueba[] = filasCri.length ? [{ modalidadId: 'cri', vueltas: 1, resultados: ordenar(filasCri) }] : [];
const maraton: Prueba[] = modalidades.flatMap((m) => {
  const filas = filasMaraton.filter((f) => modalidadDe(f.categoria, modalidades) === m.id);
  return filas.length ? [{ modalidadId: m.id, vueltas: 1, resultados: ordenar(filas) }] : [];
});

const datos = resultadosSchema.parse({
  version: 1,
  edicion: Number(a.edicion),
  estado: a.oficial ? 'oficial' : 'provisional',
  fuente: 'excel',
  generado: new Date().toISOString(),
  etapas: { cri, maraton },
  general: calcularGeneral(cri, maraton).filter((g) => g.resultados.length),
});

const salida = `src/content/resultados/${a.edicion}.json`;
writeFileSync(salida, JSON.stringify(datos, null, 1));
console.log(`${salida} (${datos.estado}): CRI ${filasCri.length}, maratón ${filasMaraton.length}, general ${datos.general.reduce((n, g) => n + g.resultados.length, 0)}`);
