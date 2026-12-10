"use client";

import { useCallback, useState } from "react";
import GuestProvider from "./GuestProvider";
import InvitacionCompacta from "./InvitacionCompacta";
import InvitationPage from "./InvitationPage";
import SobreAnimacion from "./SobreAnimacion";

/**
 * Puente entre la página (servidor) y el árbol interactivo (cliente).
 * Recibe el invitado ya resuelto en el servidor y lo inyecta en el contexto.
 *
 * Dos vistas sobre la misma URL (el ?id= se conserva, así que recargar
 * vuelve a la invitación):
 *
 *  • "invitacion": quien entra por su enlace personal ve primero el sobre
 *    (SobreAnimacion, una vez por sesión) y después solo lo esencial
 *    (saludo, formulario, fecha y lugares) y un botón para ver el resto.
 *    El estado `sobre` coordina ambos: la invitación espera oculta bajo el
 *    sobre ("cerrado"), entra en cascada cuando la tarjeta llega arriba
 *    ("revelando") y toma el relevo al desmontarse el sobre ("fuera").
 *  • "web": la página completa. Es la vista por defecto si no hay enlace
 *    personal, y también si el ?id= no corresponde a ninguna invitación: en
 *    ese caso la web completa explica el problema y no deja al visitante
 *    ante un formulario que no puede rellenar.
 */
export default function HomeClient({ invitadoInicial, slug }) {
  const [modo, setModo] = useState(invitadoInicial ? "invitacion" : "web");

  const [sobre, setSobre] = useState("cerrado");
  const revelar = useCallback(() => setSobre((s) => (s === "cerrado" ? "revelando" : s)), []);
  const sobreFuera = useCallback(() => setSobre("fuera"), []);

  const verTodo = () => {
    setModo("web");
    // La web completa empieza por la portada: se vuelve arriba del todo.
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <GuestProvider invitadoInicial={invitadoInicial} slug={slug}>
      {modo === "invitacion" ? (
        <>
          <SobreAnimacion
            id={invitadoInicial.id}
            nombre={invitadoInicial.nombre}
            onRevelar={revelar}
            onFin={sobreFuera}
          />
          <InvitacionCompacta onVerTodo={verTodo} entrada={sobre} />
        </>
      ) : (
        <InvitationPage />
      )}
    </GuestProvider>
  );
}
