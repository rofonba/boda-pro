// Protección de los enlaces que ya se han enviado por WhatsApp.
//
// El enlace de una invitación es su slug, y el slug sale del nombre. Si se
// cambia un nombre en el CSV después de enviar (por ejemplo "Acompañante" →
// "Marta"), el slug nuevo sería otro y el enlace que ya tiene el invitado
// dejaría de funcionar. Para evitarlo, una invitación marcada como enviada
// conserva su slug: se le cambia el nombre visible, pero no la dirección.
//
// Función pura (no toca Firestore) para poder probarla aparte; la usa
// migrar.js.

/**
 * @param {Array<{ slug: string, miembros: Array<{ numero: number|null }> }>} invitados
 *   invitaciones del CSV con su slug ya calculado
 * @param {Map<string, object>} existentes documentos actuales de Firestore, por id
 * @returns {Array<{ slugCsv: string, slugConservado: string }>} cambios aplicados
 *   (muta `invitados`: pone en `slug` el que ya estaba enviado)
 */
export function conservarSlugsEnviados(invitados, existentes) {
  const slugsCsv = new Set(invitados.map((inv) => inv.slug));

  // Documentos enviados cuyo slug ya no sale del CSV: candidatos a renombre.
  const enviadosSueltos = [...existentes]
    .filter(([id, datos]) => datos?.enviada === true && !slugsCsv.has(id))
    .map(([id, datos]) => ({
      id,
      numeros: new Set(
        (Array.isArray(datos.miembros) ? datos.miembros : [datos])
          .map((m) => m?.numero)
          .filter((n) => typeof n === "number")
      ),
    }));

  const cambios = [];
  const usados = new Set();

  for (const inv of invitados) {
    if (existentes.has(inv.slug)) continue; // su enlace ya existe tal cual

    // Es la misma invitación si comparte el Nº de alguna persona. Solo se
    // actúa si la correspondencia es única; si hay dudas (se han reagrupado
    // personas), no se toca nada y migrar.js avisa del documento suelto.
    const numeros = inv.miembros.map((m) => m.numero).filter((n) => typeof n === "number");
    const candidatos = enviadosSueltos.filter(
      (e) => !usados.has(e.id) && numeros.some((n) => e.numeros.has(n))
    );
    if (candidatos.length !== 1) continue;

    const [{ id }] = candidatos;
    usados.add(id);
    cambios.push({ slugCsv: inv.slug, slugConservado: id });
    inv.slug = id;
  }

  return cambios;
}
