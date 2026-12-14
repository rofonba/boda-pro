/**
 * Marcar una invitación como enviada (o no) — SOLO con sesión de /backstage.
 *
 *   PATCH /api/guests/enviada
 *   Authorization: Bearer <ID token de Firebase Authentication>
 *   { "id": "beatriz-y-xavi", "enviada": true }
 *
 * A diferencia de /api/guests (público, para el RSVP), aquí se exige la
 * sesión: el token se verifica con el Admin SDK. Así nadie de fuera puede
 * alterar nuestro control de envíos, y no hace falta abrir las reglas de
 * Firestore a escrituras desde el navegador.
 *
 * Al marcar se guarda `fechaEnvio` con la hora del servidor; al desmarcar se
 * elimina. El panel lo ve al instante por su suscripción en tiempo real.
 */

import { FieldValue } from "firebase-admin/firestore";
import { COLECCION_INVITADOS } from "@/lib/constantes";
import { getAdminAuth, getDb } from "@/lib/firebase";

const json = (cuerpo, estado = 200) =>
  Response.json(cuerpo, { status: estado, headers: { "Cache-Control": "no-store" } });

export async function PATCH(request) {
  // ── Sesión ──
  const cabecera = request.headers.get("authorization") ?? "";
  const token = cabecera.startsWith("Bearer ") ? cabecera.slice(7).trim() : "";
  if (!token) return json({ error: "Falta la sesión." }, 401);

  try {
    await getAdminAuth().verifyIdToken(token);
  } catch {
    return json({ error: "Sesión no válida o caducada. Vuelve a entrar." }, 401);
  }

  // ── Cuerpo ──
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

  // ── Escritura ──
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
