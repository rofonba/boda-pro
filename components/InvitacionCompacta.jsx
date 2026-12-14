"use client";

import { BODA } from "@/lib/event";
import CabeceraInvitacion, { CAJA_INVITACION } from "./CabeceraInvitacion";
import GuestGreeting from "./GuestGreeting";
import RsvpFormComplete from "./RsvpFormComplete";
import KeyInfo from "./KeyInfo";
import WhatsAppContact from "./WhatsAppContact";
import GiftSection from "./GiftSection";
import { useLanguage } from "./i18n/LanguageProvider";

// Separador elegante (el mismo que en la web completa)
function Separator() {
  return (
    <div className="flex items-center justify-center gap-4 py-8">
      <span className="h-px w-12 bg-linea" />
      <span className="rotate-45 text-sm text-champagne">◆</span>
      <span className="h-px w-12 bg-linea" />
    </div>
  );
}

/**
 * "Modo invitación": lo que ve un invitado al entrar por su enlace personal.
 *
 * Vista limpia y enfocada, sin menú: cabecera, saludo, formulario de
 * confirmación, resumen de fecha y lugares, contacto, regalo y un botón para
 * pasar a la web completa. El cambio de vista lo gestiona HomeClient (estado
 * `modo`). Contacto y regalo son los mismos componentes de la web completa.
 *
 * Este <main> es el "pliego" que sale del sobre (SobreAnimacion lo envuelve
 * y lo coloca dentro del bolsillo con la clase .pliego, ver globals.css). No
 * hay ninguna copia: lo que emerge es esta misma página, entera.
 *
 * @param {{ onVerTodo: () => void, inerte?: boolean }} props
 *   inerte: el sobre sigue cerrado delante; no se puede tocar ni enfocar.
 */
export default function InvitacionCompacta({ onVerTodo, inerte = false }) {
  const { t } = useLanguage();

  return (
    <main inert={inerte} className={`pliego ${CAJA_INVITACION} pb-24 pt-20 sm:pt-16`}>
      {/* Cabecera breve: monograma y fecha. En móvil el pt-20 de <main> la
          deja por debajo del selector ES/EN, que es fijo. */}
      <CabeceraInvitacion />

      {/* Bienvenida (saludo dinámico con los nombres del grupo) */}
      <GuestGreeting />

      {/* 1. Confirmación de asistencia */}
      <Separator />
      <RsvpFormComplete />

      {/* 2. Información de la boda: fecha, calendario, lugares y cómo llegar */}
      <Separator />
      <KeyInfo />

      {/* 3. Contacto (teléfonos de lib/event.js) */}
      <Separator />
      <WhatsAppContact />

      {/* 4. Regalo / luna de miel (IBAN de lib/event.js) */}
      <Separator />
      <GiftSection />

      {/* Pasar a la web completa */}
      <div className="mt-12 flex flex-col items-center gap-6 text-center">
        <button
          type="button"
          onClick={onVerTodo}
          className="w-full max-w-md rounded-full border border-champagne bg-champagne px-6 py-5 text-sm font-semibold tracking-luxe text-marfil uppercase shadow-lg transition-all hover:bg-oro hover:shadow-xl active:scale-[0.99]"
        >
          {t("Ver todos los detalles de la boda", "See all the wedding details")}
        </button>
        <p className="max-w-md text-base text-grafito">
          {t(
            "Cronograma del día, mapa, parkings, código de vestimenta y preguntas frecuentes.",
            "Schedule of the day, map, parking, dress code and frequently asked questions."
          )}
        </p>
      </div>

      <footer className="mt-20 text-center">
        <div className="font-script text-4xl text-carbon">{BODA.novios.monograma}</div>
        <p className="mt-3 text-xs tracking-luxe text-grafito uppercase">
          {t(BODA.fecha.largo, "15 May 2027")}
        </p>
      </footer>
    </main>
  );
}
