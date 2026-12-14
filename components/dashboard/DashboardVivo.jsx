"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { marcarEnviada } from "@/lib/enviadas";
import CuadroDeMando from "./CuadroDeMando";

/**
 * /dashboard interactivo.
 *
 * Arranca con la lista que ya leyó el servidor (se ve al instante, sin
 * "cargando"). Los cambios propios (marcar una invitación como enviada) se
 * reflejan al momento; los de otro dispositivo —Cristina marcando desde su
 * móvil, una respuesta nueva— aparecen al volver a esta pestaña, que vuelve
 * a pedir la lista al servidor.
 *
 * No se suscribe a Firestore desde el navegador a propósito: /dashboard no
 * tiene login y las reglas solo dejan listar la colección con sesión. El
 * tiempo real sigue estando en /backstage.
 */
export default function DashboardVivo({ invitadosIniciales }) {
  const [invitados, setInvitados] = useState(invitadosIniciales);
  const router = useRouter();

  // Al volver a la pestaña se pide la lista de nuevo al servidor…
  useEffect(() => {
    const alVolver = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [router]);

  // …y cuando llega, se adopta.
  useEffect(() => {
    setInvitados(invitadosIniciales);
  }, [invitadosIniciales]);

  const alMarcar = useCallback(async (id, enviada) => {
    await marcarEnviada(id, enviada);
    setInvitados((lista) => lista.map((inv) => (inv.id === id ? { ...inv, enviada } : inv)));
  }, []);

  return (
    <>
      <CuadroDeMando invitados={invitados} onMarcarEnviada={alMarcar} />

      <footer className="mt-20 text-center text-xs text-grafito">
        {invitados.length} invitaciones · {invitados.reduce((n, g) => n + g.miembros.length, 0)}{" "}
        personas · se actualiza al volver a esta pestaña
      </footer>
    </>
  );
}
