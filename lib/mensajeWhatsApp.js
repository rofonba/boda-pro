// Mensaje de WhatsApp con el que se envía cada invitación.
//
// Lo usa el botón "WhatsApp (Foto + Texto)" del panel. El texto es el
// acordado, tal cual; lo único que cambia de una invitación a otra es el
// enlace. Va acompañado de la ilustración (IMAGEN_WHATSAPP).

/** Dirección pública de la web (la que reciben los invitados). */
export const URL_WEB = "https://cristinayroberto.es";

/** Enlace personal de una invitación. */
export const enlaceInvitacion = (id) => `${URL_WEB}/?id=${id}`;

/** Texto completo del mensaje para la invitación con ese id (slug). */
export function mensajeWhatsApp(id) {
  return `🤍💍 NOS CASAMOS 💍🤍

Nos hace muchísima ilusión que formes parte de este día tan especial.

💌 Esta es tu invitación personalizada: 
${enlaceInvitacion(id)}

¿Qué tienes que hacer?
Abrir el enlace y completarlo. Es editable en cualquier momento hasta 1 semana antes.

🤍 Igualmente, aquí tienes el recordatorio:

¿Cuándo?
💍 Sábado, 15 de mayo de 2027

¿Dónde?
⛪️ A las 12h en la Iglesia de San Juan del Hospital. 

🥂 A las 14h en la Finca el Canónigo de Miguel Martí.

Tenemos muchas ganas de compartir este día contigo.`;
}

/**
 * Copia texto al portapapeles. Usa la API moderna y, si no está o falla
 * (Safari de iOS fuera de HTTPS o sin permiso), el truco del textarea.
 *
 * @returns {Promise<boolean>} si se ha copiado
 */
export async function copiarAlPortapapeles(texto) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    // Seguimos con el método antiguo.
  }

  const area = document.createElement("textarea");
  area.value = texto;
  // Fuera de la vista, pero seleccionable; a 16px para que iOS no haga zoom.
  area.setAttribute("readonly", "");
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px;";
  document.body.appendChild(area);
  area.focus();
  area.select();
  area.setSelectionRange(0, texto.length); // iOS
  let copiado = false;
  try {
    copiado = document.execCommand("copy");
  } catch {
    copiado = false;
  }
  area.remove();
  return copiado;
}

// ── Imagen que acompaña al mensaje ──────────────────────────────────────────

/** Ilustración vertical de la invitación (public/images). */
export const IMAGEN_WHATSAPP = "/images/invitacion-whatsapp.jpg";
const NOMBRE_IMAGEN = "invitacion-cristina-y-roberto.jpg";

let imagenEnCurso = null;

/**
 * Descarga la ilustración una sola vez y la deja lista como File.
 *
 * Conviene llamarla al abrir el panel: compartir exige que la llamada salga
 * directamente del toque del usuario, y si en ese momento hubiera que esperar
 * a la red, Safari de iOS la rechazaría.
 *
 * @returns {Promise<File|null>} null si no se pudo descargar
 */
export function precargarImagenWhatsApp() {
  imagenEnCurso ??= fetch(IMAGEN_WHATSAPP)
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
    .then((blob) => new File([blob], NOMBRE_IMAGEN, { type: "image/jpeg" }))
    .catch(() => {
      imagenEnCurso = null; // se reintentará en la siguiente llamada
      return null;
    });
  return imagenEnCurso;
}

/**
 * Comparte la invitación: en móvil abre el menú nativo con la foto y el texto
 * ya adjuntos; donde no se pueden compartir archivos (escritorio), copia el
 * texto al portapapeles.
 *
 * En los dos casos el texto queda además en el portapapeles: algunas
 * versiones de WhatsApp en iPhone reciben la foto pero descartan el texto, y
 * así basta con pegarlo como pie de foto.
 *
 * @param {string} id slug de la invitación
 * @returns {Promise<"compartido" | "cancelado" | "copiado" | "error">}
 */
export async function compartirInvitacion(id) {
  const texto = mensajeWhatsApp(id);
  // Se lanza ya, sin esperar, para no perder el "toque" antes de compartir.
  const copia = copiarAlPortapapeles(texto);

  const archivo = await precargarImagenWhatsApp();
  const datos = archivo && { files: [archivo], text: texto };

  if (datos && navigator.canShare?.(datos)) {
    try {
      await navigator.share(datos);
      return "compartido";
    } catch (error) {
      if (error?.name === "AbortError") return "cancelado"; // cerró el menú
      // Cualquier otro fallo: nos quedamos con el texto copiado.
    }
  }

  return (await copia) ? "copiado" : "error";
}

/** ¿Este dispositivo puede compartir la foto junto al texto? (móviles) */
export async function puedeCompartirFoto() {
  const archivo = await precargarImagenWhatsApp();
  return Boolean(archivo && navigator.canShare?.({ files: [archivo], text: "x" }));
}

/**
 * Copia la ilustración al portapapeles para pegarla en WhatsApp Desktop.
 * El portapapeles solo admite PNG, así que se convierte al vuelo.
 *
 * @returns {Promise<boolean>} si se ha copiado
 */
export async function copiarImagenWhatsApp() {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") return false;
  try {
    // La promesa va DENTRO del ClipboardItem: Safari exige que write() se
    // llame en el mismo toque, aunque la imagen aún se esté preparando.
    const png = (async () => {
      const archivo = await precargarImagenWhatsApp();
      if (!archivo) throw new Error("sin imagen");
      const bitmap = await createImageBitmap(archivo);
      const lienzo = document.createElement("canvas");
      lienzo.width = bitmap.width;
      lienzo.height = bitmap.height;
      lienzo.getContext("2d").drawImage(bitmap, 0, 0);
      return new Promise((ok, mal) =>
        lienzo.toBlob((b) => (b ? ok(b) : mal(new Error("sin PNG"))), "image/png")
      );
    })();
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
    return true;
  } catch {
    return false;
  }
}
