/**
 * Marcar una invitación como enviada (o no) — lo usan /dashboard y /backstage.
 *
 *   PATCH /api/guests/enviada
 *   { "id": "beatriz-y-xavi", "enviada": true }
 *
 * Sin sesión, igual que /dashboard (que tampoco tiene contraseña). La
 * escritura se hace aquí, en el servidor, con el Admin SDK, y está acotada:
 *
 *  • solo toca `enviada` y `fechaEnvio`; nada del RSVP ni de la identidad;
 *  • la invitación tiene que existir (no se pueden crear documentos);
 *  • `enviada` tiene que ser un booleano;
 *  • solo se aceptan peticiones hechas desde la propia web (cabecera Origin),
 *    para que otra página no pueda dispararlas desde el navegador de alguien.
 *
 * Lo que NO impide: quien conozca esta dirección puede marcar o desmarcar
 * envíos a mano. Es el mismo nivel de protección que tiene /dashboard.
 *
 * Al marcar se guarda `fechaEnvio` con la hora del servidor; al desmarcar se
 * elimina. /backstage lo ve al instante (tiempo real); /dashboard, al momento
 * en quien lo marca y al volver a la pestaña en los demás.
 */

import { FieldValue } from "firebase-admin/firestore";
import { COLECCION_INVITADOS } from "@/lib/constantes";
import { getDb } from "@/lib/firebase";

const json = (cuerpo, estado = 200) =>
  Response.json(cuerpo, { status: estado, headers: { "Cache-Control": "no-store" } });

/** ¿La petición viene de esta misma web? (Los navegadores mandan Origin en un PATCH.) */
function mismoOrigen(request) {
  const origen = request.headers.get("origin");
  if (!origen) return true; // herramientas sin navegador: no hay otra web de por medio
  try {
    return new URL(origen).host === request.headers.get("host");
  } catch {
    return false;
  }
}

export async function PATCH(request) {
  if (!mismoOrigen(request)) return json({ error: "Origen no permitido." }, 403);

  let cuerpo;
  try {
    cuerpo = await request.json();
  } catch {
    return json({ error: "JSON inválido." }, 400);
  }

  const id = typeof cuerpo?.id === "string" ? cuerpo.id.trim() : "";
  if (!id || id.includes("/")) return json({ error: "Falta el 'id' de la invitación." }, 400);
  if (typeof cuerpo.enviada !== "boolean") {
    return json({ error: "'enviada' debe ser true o false." }, 400);
  }

  try {
    const ref = getDb().collection(COLECCION_INVITADOS).doc(id);
    if (!(await ref.get()).exists) return json({ error: "Invitación no encontrada." }, 404);

    await ref.update(
      cuerpo.enviada
        ? { enviada: true, fechaEnvio: FieldValue.serverTimestamp() }
        : { enviada: false, fechaEnvio: FieldValue.delete() }
    );
    return json({ id, enviada: cuerpo.enviada });
  } catch (error) {
    console.error("[api/guests/enviada] PATCH falló:", error);
    return json({ error: "No se pudo guardar." }, 500);
  }
}
