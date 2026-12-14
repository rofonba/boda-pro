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

// Bloque de la entrada en cascada: `i` es su turno (70 ms entre bloques,
// ver .cascada-bloque en globals.css).
function Bloque({ i, className = "", children }) {
  return (
    <div className={`cascada-bloque ${className}`} style={{ "--i": i }}>
      {children}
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
 * Está coordinada con el sobre (SobreAnimacion) a través de `entrada`:
 *  • "cerrado":   sobre delante; todo oculto e inerte, solo se ve el fondo.
 *  • "revelando": la tarjeta ya llegó arriba; los bloques entran en cascada.
 *                 La cabecera real sigue oculta: la que se ve es la de la
 *                 tarjeta, colocada exactamente encima.
 *  • "fuera":     el sobre se ha desmontado y la cabecera real toma el relevo.
 *
 * @param {{ onVerTodo: () => void, entrada?: "cerrado" | "revelando" | "fuera" }} props
 */
export default function InvitacionCompacta({ onVerTodo, entrada = "fuera" }) {
  const { t } = useLanguage();
  const oculta = entrada === "cerrado";

  return (
    <main
      inert={oculta}
      className={`${CAJA_INVITACION} pb-24 pt-20 sm:pt-16 ${oculta ? "cascada-oculta" : "cascada-entra"}`}
    >
      {/* Cabecera breve: monograma y fecha. El sobre la localiza por el
          atributo data-* para saber adónde llevar la tarjeta (la mide en el
          momento de abrir, así que el margen superior puede cambiarse aquí
          sin tocar el sobre). En móvil el pt-20 de <main> la deja por debajo
          del selector ES/EN, que es fijo y si no rozaría el monograma. */}
      <CabeceraInvitacion
        data-cabecera-invitacion
        className={entrada === "fuera" ? "" : "opacity-0"}
      />

      {/* Bienvenida (saludo dinámico con los nombres del grupo) */}
      <Bloque i={0}>
        <GuestGreeting />
      </Bloque>

      {/* 1. Confirmación de asistencia */}
      <Bloque i={1}>
        <Separator />
        <RsvpFormComplete />
      </Bloque>

      {/* 2. Información de la boda: fecha, calendario, lugares y cómo llegar */}
      <Bloque i={2}>
        <Separator />
        <KeyInfo />
      </Bloque>

      {/* 3. Contacto (teléfonos de lib/event.js) */}
      <Bloque i={3}>
        <Separator />
        <WhatsAppContact />
      </Bloque>

      {/* 4. Regalo / luna de miel (IBAN de lib/event.js) */}
      <Bloque i={4}>
        <Separator />
        <GiftSection />
      </Bloque>

      {/* Pasar a la web completa */}
      <Bloque i={5} className="mt-12 flex flex-col items-center gap-6 text-center">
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
      </Bloque>

      <Bloque i={6}>
        <footer className="mt-20 text-center">
          <div className="font-script text-4xl text-carbon">{BODA.novios.monograma}</div>
          <p className="mt-3 text-xs tracking-luxe text-grafito uppercase">
            {t(BODA.fecha.largo, "15 May 2027")}
          </p>
        </footer>
      </Bloque>
    </main>
  );
}
