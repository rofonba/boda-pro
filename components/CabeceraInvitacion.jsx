"use client";

import { BODA } from "@/lib/event";
import { useLanguage } from "./i18n/LanguageProvider";

/**
 * Cabecera de la invitación personalizada: monograma y fecha.
 *
 * Es un componente propio porque se pinta en dos sitios que deben coincidir
 * píxel a píxel: arriba de InvitacionCompacta y dentro de la tarjeta del sobre
 * (SobreAnimacion), que al abrirse viaja hasta colocarse exactamente encima.
 * Si se cambia aquí, cambia en los dos a la vez.
 *
 * @param {{ as?: "header" | "div", className?: string }} props
 */
export default function CabeceraInvitacion({ as: Etiqueta = "header", className = "", ...resto }) {
  const { t } = useLanguage();
  return (
    <Etiqueta className={`text-center ${className}`} {...resto}>
      <div className="font-script text-5xl text-carbon">{BODA.novios.monograma}</div>
      <p className="mt-3 text-xs tracking-luxe text-grafito uppercase">
        {t(`${BODA.fecha.dia} · ${BODA.fecha.largo}`, BODA.fecha.en)}
      </p>
    </Etiqueta>
  );
}

// Caja horizontal de la invitación (ancho máximo y márgenes laterales). La
// comparten InvitacionCompacta y la copia de la cabecera del sobre para que el
// texto parta las líneas igual en ambos.
export const CAJA_INVITACION = "mx-auto w-full max-w-4xl px-3 sm:px-6";
