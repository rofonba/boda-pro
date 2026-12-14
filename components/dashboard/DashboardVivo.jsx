"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { marcarEnviada } from "@/lib/enviadas";
import { subscribeGuests } from "@/lib/guests";
import CuadroDeMando from "./CuadroDeMando";

/**
 * /dashboard en tiempo real.
 *
 * Arranca con la lista que ya leyó el servidor (se ve al instante, sin
 * "cargando") y a continuación se suscribe a Firestore: cualquier cambio
 * —una respuesta nueva, una invitación que Cristina marca como enviada desde
 * su móvil— aparece solo, sin recargar.
 *
 * Si la suscripción no se puede abrir (reglas de Firestore sin el permiso de
 * lectura, configuración de Firebase ausente, sin red…), el panel sigue
 * funcionando con los datos del servidor: los cambios propios se reflejan al
 * momento y los ajenos al volver a la pestaña (se vuelve a pedir la lista) o
 * al recargar.
 */

// Si en este tiempo no ha llegado nada, se da el tiempo real por no disponible
// (Firestore, sin conexión, reintenta en silencio y nunca avisa del fallo).
const ESPERA_CONEXION = 8000;
export default function DashboardVivo({ invitadosIniciales }) {
  const [invitados, setInvitados] = useState(invitadosIniciales);
  const [enVivo, setEnVivo] = useState(null); // null: conectando · true · false
  const router = useRouter();

  useEffect(() => {
    const espera = setTimeout(() => setEnVivo((v) => v ?? false), ESPERA_CONEXION);
    const cancelar = subscribeGuests(
      (lista) => {
        setInvitados(lista);
        setEnVivo(true); // también si conecta tarde, después de la espera
      },
      (error) => {
        console.warn("[dashboard] Sin tiempo real:", error?.code ?? error);
        setEnVivo(false);
      }
    );
    return () => {
      clearTimeout(espera);
      cancelar();
    };
  }, []);

  // Respaldo sin tiempo real: al volver a la pestaña se pide la lista de
  // nuevo al servidor, y cuando llega se adopta.
  useEffect(() => {
    if (enVivo !== false) return;
    const alVolver = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [enVivo, router]);

  useEffect(() => {
    if (enVivo !== true) setInvitados(invitadosIniciales);
  }, [invitadosIniciales]); // eslint-disable-line react-hooks/exhaustive-deps

  const alMarcar = useCallback(
    async (id, enviada) => {
      await marcarEnviada(id, enviada);
      // Con tiempo real el cambio vuelve solo por la suscripción. Sin él, se
      // refleja aquí a mano para que el botón no se quede como estaba.
      if (enVivo !== true) {
        setInvitados((lista) => lista.map((inv) => (inv.id === id ? { ...inv, enviada } : inv)));
      }
    },
    [enVivo]
  );

  return (
    <>
      <CuadroDeMando invitados={invitados} onMarcarEnviada={alMarcar} />

      <footer className="mt-20 text-center text-xs text-grafito">
        {invitados.length} invitaciones · {invitados.reduce((n, g) => n + g.miembros.length, 0)}{" "}
        personas ·{" "}
        {enVivo === true ? (
          <span className="text-emerald-600">● en tiempo real</span>
        ) : enVivo === false ? (
          "sin tiempo real: los cambios de otros dispositivos se ven al volver a esta pestaña"
        ) : (
          "conectando…"
        )}
      </footer>
    </>
  );
}
