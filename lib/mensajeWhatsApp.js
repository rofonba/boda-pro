// Mensaje de WhatsApp con el que se envía cada invitación.
//
// Lo copia el botón "Copiar WhatsApp" del panel. El texto es el acordado, tal
// cual; lo único que cambia de una invitación a otra es el enlace.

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

*¿Qué tienes que hacer?*
Abrir el enlace y completarlo. Es editable en cualquier momento hasta 1 semana antes.

🤍 Igualmente, aquí tienes el recordatorio:

*¿Cuándo?*
💍 Sábado, 15 de mayo de 2027

*¿Dónde?*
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
