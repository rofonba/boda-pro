"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  IMAGEN_WHATSAPP,
  compartirInvitacion,
  copiarImagenWhatsApp,
  precargarImagenWhatsApp,
  puedeCompartirFoto,
} from "@/lib/mensajeWhatsApp";
import { slugify } from "@/lib/slug";
import { calcularResumen } from "@/lib/stats";

/**
 * Cuadro de mando: cifras, buscador y listados con nombres.
 *
 * Recibe las invitaciones ya normalizadas (ver lib/invitacion.js) y no accede a
 * datos: lo usan /dashboard (que lee en el servidor y le pasa la lista) y
 * /backstage (que la recibe en tiempo real). Un solo sitio que mantener.
 *
 * Todos los listados trabajan en PERSONAS: cada invitación (grupo) se
 * desenrolla en sus miembros, y cada persona conserva una referencia a su
 * grupo para el autobús, la canción y el enlace.
 *
 * Control de envíos (por INVITACIÓN, que es lo que se manda por WhatsApp):
 * cada una lleva un botón para compartir su mensaje (con la foto, en móvil;
 * copiando el texto, en escritorio) y su estado "Enviada". Para
 * cambiar ese estado hace falta `onMarcarEnviada` (lo pasan los dos paneles);
 * sin él, el estado se ve pero no se edita.
 *
 * @param {{
 *   invitados: object[],
 *   onMarcarEnviada?: (id: string, enviada: boolean) => Promise<void>,
 * }} props
 */

const SIN_TILDES = (texto) => slugify(texto);

/**
 * Nombres que llevan más de una persona en toda la lista (sin tildes ni
 * mayúsculas). A esas personas se les muestra su Nº junto al nombre para
 * distinguirlas: "Ana · nº 71".
 */
function nombresRepetidos(invitaciones) {
  const veces = new Map();
  for (const inv of invitaciones) {
    for (const m of inv.miembros) {
      const clave = SIN_TILDES(m.nombre);
      veces.set(clave, (veces.get(clave) ?? 0) + 1);
    }
  }
  return new Set([...veces].filter(([, n]) => n > 1).map(([clave]) => clave));
}

/** Nº discreto junto a un nombre repetido. */
function Numero({ valor }) {
  if (valor === null || valor === undefined) return null;
  return <span className="ml-2 text-xs tracking-wide text-champagne">nº {valor}</span>;
}

/** Invitaciones → personas, con su grupo a mano. */
function desenrollar(invitaciones, repetidos) {
  return invitaciones.flatMap((inv) =>
    inv.miembros.map((m, i) => ({
      clave: `${inv.id}-${i}`,
      nombre: m.nombre,
      // Solo se enseña el Nº si el nombre está repetido en la lista.
      numero: repetidos.has(SIN_TILDES(m.nombre)) ? m.numero : null,
      asistencia: m.asistencia,
      alergia: m.alergia,
      // El autobús es del grupo, pero solo cuenta para quien viene.
      autobus: m.asistencia === "Sí" && inv.autobus,
      grupo: inv,
      esGrupo: inv.miembros.length > 1,
    }))
  );
}

// ── Piezas visuales ─────────────────────────────────────────────────────────

/** Porcentaje entero sobre el total; 0 si no hay nadie (evita dividir por cero). */
const porcentaje = (parte, total) => (total ? Math.round((parte / total) * 100) : 0);

/** Las cuatro métricas principales, en personas: cifra grande y porcentaje. */
function Metricas({ asistencia }) {
  const { total } = asistencia;
  const metricas = [
    { etiqueta: "Invitados", valor: total, destacado: true },
    { etiqueta: "Aceptadas", valor: asistencia.confirmados },
    { etiqueta: "Pendientes", valor: asistencia.pendientes },
    { etiqueta: "Rechazadas", valor: asistencia.rechazados },
  ];

  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-linea bg-linea sm:grid-cols-4">
      {metricas.map(({ etiqueta, valor, destacado }) => (
        <div key={etiqueta} className="flex flex-col items-center bg-crema/60 px-4 py-6 text-center">
          <dt className="text-[11px] tracking-luxe text-grafito uppercase">{etiqueta}</dt>
          <dd className={`mt-3 font-serif text-4xl ${destacado ? "text-champagne" : "text-carbon"}`}>
            {valor}
          </dd>
          <dd className="mt-1 text-sm text-grafito">{porcentaje(valor, total)} %</dd>
        </div>
      ))}
    </dl>
  );
}

/** Etiqueta pequeña con el estado de asistencia. */
function Estado({ valor }) {
  const estilo = {
    Sí: "border-champagne/60 text-champagne",
    No: "border-linea text-grafito line-through",
    Pendiente: "border-linea text-grafito",
  }[valor];
  return (
    <span className={`rounded-full border px-2.5 py-0.5 text-[10px] tracking-widest uppercase ${estilo}`}>
      {valor}
    </span>
  );
}

/** Nombre de una persona y, si va en grupo, el nombre del grupo debajo. */
function Persona({ persona, children }) {
  return (
    <li className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-carbon">
          {persona.nombre}
          <Numero valor={persona.numero} />
        </p>
        {persona.esGrupo && (
          <p className="mt-0.5 text-xs tracking-wide text-grafito">{persona.grupo.nombre}</p>
        )}
        {children}
      </div>
      <Estado valor={persona.asistencia} />
    </li>
  );
}

/** Barra de pestañas horizontal; en móvil se desplaza en horizontal. */
function Pestanas({ pestanas, activa, onCambiar }) {
  return (
    <div role="tablist" className="-mx-6 flex gap-1 overflow-x-auto border-b border-linea px-6">
      {pestanas.map(({ clave, titulo, cantidad }) => {
        const esActiva = clave === activa;
        return (
          <button
            key={clave}
            type="button"
            role="tab"
            aria-selected={esActiva}
            onClick={() => onCambiar(clave)}
            className={`-mb-px shrink-0 border-b-2 px-4 py-3 text-[11px] tracking-luxe uppercase transition-colors ${
              esActiva
                ? "border-champagne text-carbon"
                : "border-transparent text-grafito hover:text-carbon"
            }`}
          >
            {titulo}
            <span className={`ml-2 ${esActiva ? "text-champagne" : "text-grafito/70"}`}>
              {cantidad}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ── Envío por WhatsApp ──────────────────────────────────────────────────────

const BOTON_ENVIO =
  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[10px] font-medium tracking-widest whitespace-nowrap uppercase transition-colors";
const VERDE = "border-emerald-600/50 bg-emerald-600/10 text-emerald-600";
const GRIS = "border-linea text-grafito";

function IconoCompartir() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 15V4m0 0L8 8m4-4 4 4" />
      <path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </svg>
  );
}

const AVISO_COPIADO = "Texto copiado (en móvil adjunta también la foto automáticamente)";

/**
 * Botón "WhatsApp (Foto + Texto)" de una invitación.
 *
 * En móvil abre el menú nativo de compartir con la ilustración y el mensaje
 * personalizado; en escritorio copia el mensaje y lo avisa. La lógica está
 * en lib/mensajeWhatsApp.js.
 */
function BotonWhatsApp({ id }) {
  const [estado, setEstado] = useState("reposo"); // reposo | compartido | copiado | error
  const temporizador = useRef(null);
  useEffect(() => () => clearTimeout(temporizador.current), []);

  const compartir = async () => {
    const resultado = await compartirInvitacion(id);
    clearTimeout(temporizador.current);
    if (resultado === "cancelado") return setEstado("reposo");
    setEstado(resultado);
    temporizador.current = setTimeout(() => setEstado("reposo"), resultado === "copiado" ? 4000 : 2000);
  };

  const texto = {
    reposo: "WhatsApp (Foto + Texto)",
    compartido: "¡Compartido!",
    copiado: "¡Texto copiado!",
    error: "No se pudo copiar",
  }[estado];

  return (
    <>
      <button
        type="button"
        onClick={compartir}
        className={`${BOTON_ENVIO} ${
          estado === "compartido" || estado === "copiado"
            ? VERDE
            : estado === "error"
              ? "border-red-400 text-red-600"
              : "border-champagne/60 text-champagne hover:bg-champagne/15"
        }`}
      >
        {estado === "reposo" && <IconoCompartir />}
        <span>{texto}</span>
      </button>
      <span aria-live="polite" className={estado === "copiado" ? "order-last basis-full text-xs text-grafito" : "sr-only"}>
        {estado === "copiado" ? AVISO_COPIADO : ""}
      </span>
    </>
  );
}

/**
 * Accesos a la ilustración, arriba del panel: descargarla o copiarla para
 * pegarla a mano en WhatsApp Desktop (donde no se puede compartir con foto).
 */
function ImagenWhatsApp() {
  const [copia, setCopia] = useState("reposo"); // reposo | copiada | error
  const [conFoto, setConFoto] = useState(null); // ¿este dispositivo comparte la foto?
  const temporizador = useRef(null);

  useEffect(() => {
    // Deja la imagen descargada para que compartir sea inmediato al tocar.
    precargarImagenWhatsApp();
    puedeCompartirFoto().then(setConFoto);
    return () => clearTimeout(temporizador.current);
  }, []);

  const copiar = async () => {
    setCopia((await copiarImagenWhatsApp()) ? "copiada" : "error");
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setCopia("reposo"), 2500);
  };

  const estilo = `${BOTON_ENVIO} border-linea text-grafito hover:border-champagne/60 hover:text-champagne`;

  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border border-linea bg-crema/40 p-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={IMAGEN_WHATSAPP}
        alt="Ilustración de la invitación"
        width={1086}
        height={1448}
        loading="lazy"
        className="h-20 w-auto rounded border border-linea"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-carbon">Foto de la invitación</p>
        <p className="mt-0.5 text-xs text-grafito">
          {conFoto
            ? "En este dispositivo, cada botón de WhatsApp la adjunta junto al texto."
            : "En el ordenador se copia solo el texto: descarga o copia aquí la foto para pegarla en WhatsApp."}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <a href={IMAGEN_WHATSAPP} download="invitacion-cristina-y-roberto.jpg" className={estilo}>
            Descargar imagen
          </a>
          <button type="button" onClick={copiar} className={copia === "copiada" ? `${BOTON_ENVIO} ${VERDE}` : estilo}>
            <span aria-live="polite">
              {copia === "copiada" ? "¡Imagen copiada!" : copia === "error" ? "No se pudo: descárgala" : "Copiar imagen"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Estado "Enviada" de una invitación. Con `onMarcar` es un botón que lo
 * cambia en Firestore; sin él, una etiqueta de solo lectura.
 */
function BotonEnviada({ invitacion, onMarcar }) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const { id, enviada } = invitacion;
  const texto = enviada ? "Enviada ✓" : onMarcar ? "Marcar enviada" : "Sin enviar";

  if (!onMarcar) {
    return <span className={`${BOTON_ENVIO} ${enviada ? VERDE : GRIS}`}>{texto}</span>;
  }

  const alternar = async () => {
    setGuardando(true);
    setError("");
    try {
      await onMarcar(id, !enviada);
    } catch (e) {
      setError(e?.message || "No se pudo guardar.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={alternar}
        disabled={guardando}
        aria-pressed={enviada}
        title={enviada ? "Pulsa para desmarcarla" : "Pulsa cuando la hayas enviado"}
        className={`${BOTON_ENVIO} disabled:opacity-50 ${
          enviada ? VERDE : `${GRIS} hover:border-emerald-600/50 hover:text-emerald-600`
        }`}
      >
        {guardando ? "Guardando…" : texto}
      </button>
      {error && (
        <span role="alert" className="basis-full text-xs text-red-600">
          {error}
        </span>
      )}
    </>
  );
}

/** Los dos controles de envío de una invitación, juntos. */
function AccionesEnvio({ invitacion, onMarcar, className = "" }) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <BotonWhatsApp id={invitacion.id} />
      <BotonEnviada invitacion={invitacion} onMarcar={onMarcar} />
    </div>
  );
}

const FILTROS_ENVIO = [
  { clave: "sin-enviar", titulo: "Sin enviar", pasa: (inv) => !inv.enviada },
  { clave: "enviadas", titulo: "Enviadas", pasa: (inv) => inv.enviada },
  { clave: "todas", titulo: "Todas", pasa: () => true },
];

/** Contador "Enviadas: X / N", filtro y lista de invitaciones para ir enviando. */
function ControlEnvios({ invitados, onMarcar }) {
  const [filtro, setFiltro] = useState("sin-enviar");
  const total = invitados.length;
  const enviadas = invitados.filter((inv) => inv.enviada).length;
  const actual = FILTROS_ENVIO.find((f) => f.clave === filtro) ?? FILTROS_ENVIO[0];
  const lista = invitados.filter(actual.pasa);

  return (
    <section className="mt-16">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="text-[11px] tracking-luxe text-grafito uppercase">Envío por WhatsApp</h2>
        <p className="font-serif text-2xl text-carbon">
          Enviadas: <span className="text-champagne">{enviadas}</span> / {total}
        </p>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-linea" aria-hidden>
        <div
          className="h-full rounded-full bg-emerald-600/70 transition-[width] duration-500"
          style={{ width: `${porcentaje(enviadas, total)}%` }}
        />
      </div>

      <ImagenWhatsApp />

      <div role="group" aria-label="Filtrar por envío" className="mt-6 flex flex-wrap gap-2">
        {FILTROS_ENVIO.map((f) => {
          const activo = f.clave === actual.clave;
          return (
            <button
              key={f.clave}
              type="button"
              aria-pressed={activo}
              onClick={() => setFiltro(f.clave)}
              className={`rounded-full border px-4 py-2 text-[11px] tracking-luxe uppercase transition-colors ${
                activo
                  ? "border-champagne bg-champagne text-marfil"
                  : "border-linea text-grafito hover:text-carbon"
              }`}
            >
              {f.titulo}
              <span className="ml-2 opacity-70">{invitados.filter(f.pasa).length}</span>
            </button>
          );
        })}
      </div>

      {lista.length === 0 ? (
        <p className="py-6 text-sm italic text-grafito">
          {actual.clave === "sin-enviar" ? "¡Todas enviadas!" : "Ninguna todavía."}
        </p>
      ) : (
        <ul className="mt-4 max-h-[34rem] divide-y divide-linea overflow-y-auto border-y border-linea">
          {lista.map((inv) => (
            <li key={inv.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 pr-1">
              <div className="min-w-0">
                <p className="text-carbon">
                  <span className="mr-2 text-xs text-grafito">{inv.numero ?? "—"}</span>
                  {inv.nombre}
                </p>
                <a
                  href={`/?id=${inv.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-champagne underline"
                >
                  /?id={inv.id}
                </a>
              </div>
              <AccionesEnvio invitacion={inv} onMarcar={onMarcar} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Tarjeta de una invitación completa: resultado del buscador. */
function TarjetaInvitacion({ invitacion, repetidos, onMarcar }) {
  const inv = invitacion;
  const alguienViene = inv.miembros.some((m) => m.asistencia === "Sí");

  return (
    <li className="rounded-lg border border-linea bg-crema/40 px-5 py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-serif text-xl text-carbon">{inv.nombre}</h3>
        <a
          href={`/?id=${inv.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-champagne underline"
        >
          /?id={inv.id}
        </a>
      </div>

      <AccionesEnvio invitacion={inv} onMarcar={onMarcar} className="mt-3" />

      <ul className="mt-4 divide-y divide-linea border-y border-linea">
        {inv.miembros.map((m, i) => (
          <li key={i} className="flex items-start justify-between gap-4 py-2.5">
            <div>
              <p className="text-carbon">
                {m.nombre}
                {repetidos.has(SIN_TILDES(m.nombre)) && <Numero valor={m.numero} />}
              </p>
              {m.alergia && (
                <p className="mt-0.5 text-sm text-grafito">
                  <span className="text-[10px] tracking-widest uppercase">Alergia · </span>
                  {m.alergia}
                </p>
              )}
            </div>
            <Estado valor={m.asistencia} />
          </li>
        ))}
      </ul>

      <dl className="mt-4 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
        <div className="flex gap-2">
          <dt className="text-grafito">Autobús:</dt>
          <dd className="text-carbon">{alguienViene && inv.autobus ? "Sí" : "No"}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-grafito">Canción:</dt>
          <dd className="text-carbon">{inv.cancion || "—"}</dd>
        </div>
      </dl>
    </li>
  );
}

// ── Cuadro de mando ─────────────────────────────────────────────────────────

export default function CuadroDeMando({ invitados, onMarcarEnviada }) {
  const [busqueda, setBusqueda] = useState("");
  const [tabActiva, setTabActiva] = useState("pendientes");

  const resumen = useMemo(() => calcularResumen(invitados), [invitados]);
  const repetidos = useMemo(() => nombresRepetidos(invitados), [invitados]);
  const personas = useMemo(() => desenrollar(invitados, repetidos), [invitados, repetidos]);

  // Búsqueda sin tildes ni mayúsculas, por nombre de persona o de invitación.
  const resultados = useMemo(() => {
    const termino = SIN_TILDES(busqueda.trim());
    if (!termino) return null;
    return invitados.filter(
      (inv) =>
        SIN_TILDES(inv.nombre).includes(termino) ||
        inv.miembros.some((m) => SIN_TILDES(m.nombre).includes(termino))
    );
  }, [busqueda, invitados]);

  const pendientes = personas.filter((p) => p.asistencia === "Pendiente");
  const confirmados = personas.filter((p) => p.asistencia === "Sí");
  const rechazados = personas.filter((p) => p.asistencia === "No");
  const autobus = personas.filter((p) => p.autobus);
  const alergias = personas.filter((p) => p.asistencia === "Sí" && p.alergia.trim());
  const canciones = invitados.filter((inv) => inv.cancion.trim());

  return (
    <>
      {/* ── Métricas principales ── */}
      <Metricas asistencia={resumen.asistencia} />

      {/* ── Buscador ── */}
      <section className="mt-16">
        <label htmlFor="buscador" className="text-[11px] tracking-luxe text-grafito uppercase">
          Buscar invitado
        </label>
        <input
          id="buscador"
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Nombre de la persona o de la invitación"
          autoComplete="off"
          className="mt-3 w-full rounded-lg border border-linea bg-crema px-4 py-3 text-carbon placeholder-grafito/50 transition-all focus:border-champagne focus:outline-none focus:ring-2 focus:ring-champagne/20"
        />

        {resultados && (
          <div className="mt-6">
            {resultados.length === 0 ? (
              <p className="text-sm italic text-grafito">Nadie coincide con «{busqueda.trim()}».</p>
            ) : (
              <ul className="space-y-4">
                {resultados.map((inv) => (
                  <TarjetaInvitacion
                    key={inv.id}
                    invitacion={inv}
                    repetidos={repetidos}
                    onMarcar={onMarcarEnviada}
                  />
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* ── Control de envíos por WhatsApp ── */}
      <ControlEnvios invitados={invitados} onMarcar={onMarcarEnviada} />

      {/* ── Listados con nombres, por pestañas ── */}
      {(() => {
        const enlace = (p) => (
          <a
            href={`/?id=${p.grupo.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-block text-xs text-champagne underline"
          >
            /?id={p.grupo.id}
          </a>
        );

        const pestanas = [
          {
            clave: "pendientes",
            titulo: "Pendientes",
            elementos: pendientes,
            vacio: "Todo el mundo ha contestado.",
            fila: (p) => (
              <Persona key={p.clave} persona={p}>
                {enlace(p)}
                <AccionesEnvio invitacion={p.grupo} onMarcar={onMarcarEnviada} className="mt-2" />
              </Persona>
            ),
          },
          {
            clave: "confirmados",
            titulo: "Confirmados",
            elementos: confirmados,
            vacio: "Todavía nadie ha confirmado.",
            fila: (p) => <Persona key={p.clave} persona={p} />,
          },
          {
            clave: "rechazados",
            titulo: "Rechazados",
            elementos: rechazados,
            vacio: "Nadie ha dicho que no.",
            fila: (p) => <Persona key={p.clave} persona={p} />,
          },
          {
            clave: "autobus",
            titulo: "Autobús",
            elementos: autobus,
            vacio: "Nadie ha pedido plaza en el autobús.",
            fila: (p) => <Persona key={p.clave} persona={p} />,
          },
          {
            clave: "alergias",
            titulo: "Alergias",
            elementos: alergias,
            vacio: "Ningún asistente ha indicado alergias.",
            fila: (p) => (
              <Persona key={p.clave} persona={p}>
                <p className="mt-1 text-sm text-grafito">{p.alergia}</p>
              </Persona>
            ),
          },
          {
            clave: "canciones",
            titulo: "Canciones",
            elementos: canciones,
            vacio: "Todavía no hay peticiones musicales.",
            fila: (inv) => (
              <li key={inv.id} className="py-3">
                <p className="text-carbon">{inv.cancion}</p>
                <p className="mt-0.5 text-xs tracking-wide text-grafito">{inv.nombre}</p>
              </li>
            ),
          },
        ];
        const actual = pestanas.find((t) => t.clave === tabActiva) ?? pestanas[0];

        return (
          <section className="mt-16">
            <Pestanas
              pestanas={pestanas.map(({ clave, titulo, elementos }) => ({
                clave,
                titulo,
                cantidad: elementos.length,
              }))}
              activa={actual.clave}
              onCambiar={setTabActiva}
            />
            {actual.elementos.length === 0 ? (
              <p className="py-6 text-sm italic text-grafito">{actual.vacio}</p>
            ) : (
              <ul role="tabpanel" className="divide-y divide-linea">
                {actual.elementos.map(actual.fila)}
              </ul>
            )}
          </section>
        );
      })()}
    </>
  );
}
