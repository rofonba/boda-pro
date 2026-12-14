"use client";

import { BODA } from "@/lib/event";
import { useLanguage } from "./i18n/LanguageProvider";

/** Cabecera de la invitación personalizada: monograma y fecha. */
export default function CabeceraInvitacion({ className = "" }) {
  const { t } = useLanguage();
  return (
    <header className={`text-center ${className}`}>
      <div className="font-script text-5xl text-carbon">{BODA.novios.monograma}</div>
      <p className="mt-3 text-xs tracking-luxe text-grafito uppercase">
        {t(`${BODA.fecha.dia} · ${BODA.fecha.largo}`, BODA.fecha.en)}
      </p>
    </header>
  );
}

// Caja horizontal de la invitación (ancho máximo y márgenes laterales).
export const CAJA_INVITACION = "mx-auto w-full max-w-4xl px-3 sm:px-6";
