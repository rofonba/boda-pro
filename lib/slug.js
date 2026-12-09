// Generación de slugs — ÚNICA fuente de verdad.
//
// Este módulo lo comparten el script de migración (migrar.js) y la API
// (app/api/guests/route.js) a propósito: si cada uno tuviera su propia copia,
// cualquier divergencia haría que las URLs dejaran de encontrar al invitado.
// Si tocas la lógica, tócala solo aquí.

/** Slug de reserva cuando un nombre no deja ningún carácter válido. */
const SLUG_RESERVA = "invitado";

/**
 * Convierte un nombre en un slug limpio, humano y apto para URL.
 *
 *   "Virginia Agudo"  → "virginia-agudo"
 *   "Joaquín"         → "joaquin"
 *   "Mª Jose"         → "ma-jose"
 *   "Jose luis"       → "jose-luis"
 *
 * Usa NFKD (no NFD) para que las tildes desaparezcan (á→a, ñ→n) y además los
 * caracteres de compatibilidad se resuelvan a su letra base (ª→a, º→o).
 *
 * @param {string} texto
 * @returns {string} slug, o "" si el texto no deja ningún carácter útil
 */
export function slugify(texto) {
  if (typeof texto !== "string") return "";

  return texto
    .normalize("NFKD") // á→a+´, ñ→n+~, ª→a
    .replace(/[\u0300-\u036f]/g, "") // elimina los acentos ya separados
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-") // todo lo que no sea letra/número → guion
    .replace(/^-+|-+$/g, ""); // sin guiones sobrantes en los extremos
}

/**
 * Convierte una lista de invitaciones en slugs ÚNICOS, preservando el orden.
 *
 * Necesario porque el listado repite nombres de pila (hay cuatro "Ana" que van
 * solas): sin desambiguar, unos documentos sobrescribirían a otros en
 * Firestore y se perderían invitados.
 *
 * Regla: cuando dos o más invitaciones generan el mismo slug, TODAS ellas
 * llevan como sufijo su Nº del listado:
 *
 *   Ana (nº 71), Ana (nº 103), Ana (nº 120) → "ana-71", "ana-103", "ana-120"
 *
 * Se usa el Nº y no un contador (-2, -3) a propósito: el Nº identifica a la
 * persona, así que su enlace no cambia aunque se añadan, quiten o reordenen
 * otras filas con el mismo nombre. Las invitaciones con nombre único se quedan
 * con el slug limpio. El nombre visible no se toca nunca: el Nº solo vive en
 * el ID del documento (= el ?id= de la URL).
 *
 * Lanza un error, en vez de pisar un documento, si tras aplicar la regla
 * siguiera habiendo dos slugs iguales o faltara el Nº necesario.
 *
 * @param {Array<{ nombre: string, numero: number|null }>} invitaciones
 * @returns {Array<{ nombre: string, numero: number|null, slug: string, base: string, repetido: boolean }>}
 */
export function slugsUnicos(invitaciones) {
  const bases = invitaciones.map((inv) => slugify(inv.nombre) || SLUG_RESERVA);

  const veces = new Map();
  bases.forEach((base) => veces.set(base, (veces.get(base) ?? 0) + 1));

  const resultado = invitaciones.map((inv, i) => {
    const base = bases[i];
    const repetido = veces.get(base) > 1;

    if (repetido && inv.numero === null) {
      throw new Error(
        `"${inv.nombre}" está repetido y no tiene Nº con el que diferenciarlo.`
      );
    }
    return { ...inv, base, repetido, slug: repetido ? `${base}-${inv.numero}` : base };
  });

  // Red de seguridad: nunca dos invitaciones con el mismo documento.
  const vistos = new Map();
  for (const r of resultado) {
    if (vistos.has(r.slug)) {
      throw new Error(
        `Dos invitaciones generan el mismo ID "${r.slug}": "${vistos.get(r.slug)}" y ` +
          `"${r.nombre}". Revisa sus nombres o su Nº en el CSV.`
      );
    }
    vistos.set(r.slug, r.nombre);
  }

  return resultado;
}
