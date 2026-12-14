// Marcar una invitación como enviada desde el navegador.
//
// La comparten /dashboard y /backstage. La escritura la hace el servidor
// (app/api/guests/enviada), no el navegador contra Firestore.

/**
 * @param {string} id slug de la invitación
 * @param {boolean} enviada
 * @throws {Error} con un mensaje legible si no se pudo guardar
 */
export async function marcarEnviada(id, enviada) {
  const respuesta = await fetch("/api/guests/enviada", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, enviada }),
  });
  if (!respuesta.ok) {
    const cuerpo = await respuesta.json().catch(() => ({}));
    throw new Error(cuerpo.error || "No se pudo guardar.");
  }
}
