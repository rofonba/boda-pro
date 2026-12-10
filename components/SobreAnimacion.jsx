"use client";

import { useEffect, useRef, useState } from "react";
import CabeceraInvitacion, { CAJA_INVITACION } from "./CabeceraInvitacion";
import { useLanguage } from "./i18n/LanguageProvider";

/**
 * Sobre de apertura para la invitación personalizada.
 *
 * Solo lo monta HomeClient en "modo invitación" (enlace con ?id= válido), así
 * que nunca aparece en la web general ni en los paneles.
 *
 * No es una pantalla que tapa la página y luego se desvanece: el sobre flota
 * sobre el fondo real mientras InvitacionCompacta espera debajo con todo
 * oculto. Al abrirlo (toque o deslizar hacia arriba):
 *
 *  1. la solapa gira, la tarjeta sale y el cuerpo del sobre cae fuera;
 *  2. la tarjeta lleva dentro una copia exacta de la cabecera de la invitación
 *     y viaja hasta colocarse justo encima de la real (se mide en `abrir`);
 *  3. su papel se funde con el fondo y avisa a la página (`onRevelar`) para
 *     que los bloques entren en cascada;
 *  4. se desmonta (`onFin`) y la cabecera real aparece en ese mismo render:
 *     como ambas coinciden píxel a píxel, el relevo no se ve.
 *
 * La coreografía es una sola clase (.sobre-abriendo) que dispara animaciones
 * de transform/opacity en globals.css; aquí solo hay dos temporizadores.
 * Con prefers-reduced-motion no hay movimiento: un fundido corto y listo.
 *
 * Construcción (de atrás hacia delante): forro → tarjeta → bolsillo delantero
 * (pliegues izquierdo, derecho e inferior, con el destinatario manuscrito) →
 * sombra de la solapa → solapa (con cara trasera propia para el giro 3D) →
 * lacre. El papel es crema fijo de día y de noche.
 */

// ── Paleta fija del sobre ───────────────────────────────────────────────────
const ORO = "#c8aa6e";
const ORO_OSCURO = "#9c7d45";

// ── Tiempos (ms). Deben coincidir con las animaciones de globals.css ───────
const REVELAR = 1000; // la tarjeta ya está arriba: empieza la cascada
const FIN = 1800; // todo ha terminado: se desmonta el sobre
const FUNDIDO_REDUCIDO = 400; // con movimiento reducido
const UMBRAL_DESLIZAR = 36; // px hacia arriba para abrir con el dedo

// Geometría: la solapa ocupa el 55 % de la altura y su vértice está en el
// centro horizontal. El lacre se centra exactamente en ese punto.
const ALTURA_SOLAPA = 55;

// Textura opcional (public/textures/papel-algodon.webp). next.config.mjs deja
// aquí su ruta solo si el archivo existe; si no, queda el degradado.
const TEXTURA = process.env.NEXT_PUBLIC_TEXTURA_PAPEL;
const ESTILO_RAIZ = TEXTURA ? { "--papel-textura": `url("${TEXTURA}")` } : undefined;

const claveSesion = (id) => `sobre_abierto_${id}`;

// ── Sello de lacre 3D (SVG con borde orgánico) ───────────────────────────────
function SelloLacre() {
  return (
    <div
      className="sobre-sello sobre-pieza relative h-[76px] w-[76px]"
      style={{
        filter: "drop-shadow(0 6px 10px rgba(0,0,0,0.35)) drop-shadow(0 1px 2px rgba(0,0,0,0.25))",
      }}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden>
        <defs>
          {/* Oro metálico: luz arriba a la izquierda, sombra abajo a la derecha */}
          <radialGradient id="lacre-oro" cx="35%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#f1e2bd" />
            <stop offset="35%" stopColor="#d6b97c" />
            <stop offset="75%" stopColor="#b08d52" />
            <stop offset="100%" stopColor="#8a6d3a" />
          </radialGradient>
          <linearGradient id="lacre-aro" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7d6134" />
            <stop offset="50%" stopColor="#e8d4a4" />
            <stop offset="100%" stopColor="#7d6134" />
          </linearGradient>
          <clipPath id="lacre-clip">
            <path d="M50 4c9-2 17 2 24 7 7 6 15 11 19 20 3 9-1 18-2 27s3 18-3 25-16 9-25 11-18 5-27 1-13-13-19-21S3 56 4 47s7-17 13-24S41 6 50 4z" />
          </clipPath>
        </defs>

        {/* Cuerpo del lacre: borde irregular, como cera vertida */}
        <path
          d="M50 4c9-2 17 2 24 7 7 6 15 11 19 20 3 9-1 18-2 27s3 18-3 25-16 9-25 11-18 5-27 1-13-13-19-21S3 56 4 47s7-17 13-24S41 6 50 4z"
          fill="url(#lacre-oro)"
        />
        {/* Reborde exterior ligeramente levantado */}
        <path
          d="M50 4c9-2 17 2 24 7 7 6 15 11 19 20 3 9-1 18-2 27s3 18-3 25-16 9-25 11-18 5-27 1-13-13-19-21S3 56 4 47s7-17 13-24S41 6 50 4z"
          fill="none"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="1.2"
        />
        {/* Aro interior en bajorrelieve */}
        <circle cx="50" cy="50" r="33" fill="none" stroke="rgba(70,50,20,0.45)" strokeWidth="2.2" />
        <circle cx="50" cy="50" r="33" fill="none" stroke="url(#lacre-aro)" strokeWidth="1" />
        <circle cx="49.3" cy="49.3" r="30.5" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.8" />

        {/* Iniciales en relieve: sombra, luz y cuerpo */}
        <g fontFamily="var(--font-playfair), serif" fontSize="22" textAnchor="middle" letterSpacing="1">
          <text x="50" y="58.6" fill="rgba(60,42,15,0.55)">C &amp; R</text>
          <text x="49.4" y="57.2" fill="rgba(255,250,235,0.75)">C &amp; R</text>
          <text x="50" y="58" fill="#6f5630">C &amp; R</text>
        </g>

        {/* Brillo especular que recorre el sello en reposo */}
        <g clipPath="url(#lacre-clip)">
          <rect
            className="sello-brillo"
            x="-20"
            y="-10"
            width="34"
            height="120"
            fill="url(#lacre-brillo)"
          />
          <linearGradient id="lacre-brillo" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(255,255,255,0)" />
            <stop offset="50%" stopColor="rgba(255,255,255,0.45)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
        </g>
      </svg>
    </div>
  );
}

// ── Componente ──────────────────────────────────────────────────────────────
export default function SobreAnimacion({ id, nombre, onRevelar, onFin }) {
  const { t } = useLanguage();
  // "cerrado" → "abriendo" (o "cerrando" con movimiento reducido) → "fuera"
  const [fase, setFase] = useState("cerrado");
  const raiz = useRef(null);
  const copiaCabecera = useRef(null);
  const inicioY = useRef(null);
  const temporizadores = useRef([]);

  // Si ya se abrió en esta sesión (recarga, cambio de idioma…), no se repite.
  useEffect(() => {
    try {
      if (sessionStorage.getItem(claveSesion(id))) {
        setFase("fuera");
        onFin?.();
      }
    } catch {
      // Sin sessionStorage se muestra igualmente; solo se repetiría al recargar.
    }
  }, [id, onFin]);

  // Sin scroll de fondo mientras el sobre esté delante.
  useEffect(() => {
    if (fase === "fuera") return;
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previo;
    };
  }, [fase]);

  useEffect(() => () => temporizadores.current.forEach(clearTimeout), []);

  const abrir = () => {
    if (fase !== "cerrado") return;
    try {
      sessionStorage.setItem(claveSesion(id), "1");
    } catch {
      // Da igual: el sobre se abre de todos modos.
    }

    const despues = (fn, ms) => temporizadores.current.push(setTimeout(fn, ms));

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Sin movimiento: la página aparece ya y el sobre se funde encima.
      onFin?.();
      setFase("cerrando");
      despues(() => setFase("fuera"), FUNDIDO_REDUCIDO);
      return;
    }

    // Destino de la tarjeta: la distancia entre el centro de su copia de la
    // cabecera y el centro de la cabecera real de la página.
    if (window.scrollY !== 0) window.scrollTo({ top: 0, behavior: "instant" });
    const real = document.querySelector("[data-cabecera-invitacion]")?.getBoundingClientRect();
    const copia = copiaCabecera.current?.getBoundingClientRect();
    if (real && copia && raiz.current) {
      const dx = real.left + real.width / 2 - (copia.left + copia.width / 2);
      const dy = real.top + real.height / 2 - (copia.top + copia.height / 2);
      raiz.current.style.setProperty("--tarjeta-dx", `${dx}px`);
      raiz.current.style.setProperty("--tarjeta-dy", `${dy}px`);
    }

    setFase("abriendo");
    despues(() => onRevelar?.(), REVELAR);
    despues(() => {
      setFase("fuera");
      onFin?.();
    }, FIN);
  };

  // Deslizar hacia arriba sobre cualquier punto de la pantalla también abre.
  const alPulsar = (e) => {
    inicioY.current = e.clientY;
  };
  const alMover = (e) => {
    if (inicioY.current === null) return;
    if (inicioY.current - e.clientY > UMBRAL_DESLIZAR) {
      inicioY.current = null;
      abrir();
    }
  };
  const alSoltar = () => {
    inicioY.current = null;
  };

  if (fase === "fuera") return null;

  const abriendo = fase === "abriendo";

  return (
    <div
      ref={raiz}
      role="dialog"
      aria-modal="true"
      aria-label={t("Invitación", "Invitation")}
      onPointerDown={alPulsar}
      onPointerMove={alMover}
      onPointerUp={alSoltar}
      onPointerCancel={alSoltar}
      style={ESTILO_RAIZ}
      className={`fixed inset-0 z-50 flex touch-none flex-col items-center justify-center overflow-hidden px-6 select-none ${
        abriendo ? "sobre-abriendo" : ""
      } ${fase === "cerrando" ? "sobre-cerrando" : ""}`}
    >
      {/* Viñeta suave para centrar la mirada; detrás se ve el fondo real */}
      <div
        aria-hidden
        className="sobre-vineta sobre-pieza pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.16) 100%)",
        }}
      />

      {/* El sobre entero es el botón: vale tocar el papel o el lacre */}
      <button
        type="button"
        onClick={abrir}
        disabled={fase !== "cerrado"}
        aria-label={t("Abrir el sobre", "Open the envelope")}
        className="relative w-full max-w-sm cursor-pointer touch-none outline-none focus-visible:ring-2 focus-visible:ring-champagne/60 disabled:cursor-default"
      >
        {/* Escena. No lleva transform propio: cada pieza es hermana de las
            demás y su z-index decide el orden, de modo que la tarjeta sale de
            DENTRO del bolsillo y por delante de la solapa ya abierta. */}
        <div className="relative aspect-[4/3] w-full">
          {/* a) Forro interior: champán oscuro */}
          <div
            className="sobre-cuerpo sobre-pieza absolute inset-0 overflow-hidden rounded-md"
            style={{
              zIndex: 0,
              background: "linear-gradient(160deg, #cdb582 0%, #b89a5e 45%, #a98a4f 100%)",
              boxShadow: "0 30px 50px -22px rgba(0,0,0,0.5), 0 10px 18px -12px rgba(0,0,0,0.3)",
            }}
          >
            <span
              aria-hidden
              className="absolute inset-0"
              style={{ boxShadow: "inset 0 14px 24px -12px rgba(0,0,0,0.45)" }}
            />
          </div>

          {/* b) Tarjeta interior. Tres capas: el papel (se funde al final), y
              la cabecera de la invitación por duplicado (tinta → tema). */}
          <div className="sobre-tarjeta sobre-pieza absolute inset-x-7 top-5 bottom-5" style={{ zIndex: 1 }}>
            <div
              aria-hidden
              className="sobre-tarjeta-papel sobre-papel sobre-pieza absolute inset-0 rounded-[3px]"
              style={{
                boxShadow:
                  "0 18px 30px -16px rgba(0,0,0,0.35), 0 1px 2px rgba(0,0,0,0.12), inset 0 0 0 1px rgba(255,255,255,0.9)",
              }}
            >
              {/* Doble filete dorado */}
              <span
                className="absolute inset-2 rounded-[2px]"
                style={{ boxShadow: `0 0 0 1px ${ORO}, inset 0 0 0 1px rgba(200,170,110,0.55)` }}
              />
              <span
                className="absolute inset-[13px] rounded-[1px]"
                style={{ boxShadow: `0 0 0 0.5px ${ORO_OSCURO}` }}
              />
            </div>

            {/* Copia de la cabecera, centrada en la tarjeta y con la misma
                caja que la página para que parta las líneas igual. Empieza
                reducida (cabe en la tarjeta) y llega a tamaño real. */}
            <div aria-hidden className="absolute top-1/2 left-1/2 w-screen -translate-x-1/2 -translate-y-1/2">
              <div className="sobre-tarjeta-contenido sobre-pieza">
                <div ref={copiaCabecera} className={`${CAJA_INVITACION} grid`}>
                  <CabeceraInvitacion
                    as="div"
                    className="sobre-cabecera-tinta sobre-tinta sobre-pieza [grid-area:1/1]"
                  />
                  <CabeceraInvitacion
                    as="div"
                    className="sobre-cabecera-tema sobre-pieza [grid-area:1/1]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* c) Bolsillo delantero: pliegues izquierdo, derecho e inferior */}
          <div className="sobre-cuerpo sobre-pieza absolute inset-0" style={{ zIndex: 2 }}>
            <div
              className="sobre-papel absolute inset-0"
              style={{
                "--papel-angulo": "100deg",
                clipPath: `polygon(0 0, 50% ${ALTURA_SOLAPA - 3}%, 0 100%)`,
              }}
            />
            <div
              className="sobre-papel absolute inset-0"
              style={{
                "--papel-angulo": "260deg",
                clipPath: `polygon(100% 0, 50% ${ALTURA_SOLAPA - 3}%, 100% 100%)`,
              }}
            />
            {/* Pliegue inferior (en V), por encima de los laterales; la sombra
                va en un envoltorio para que el clip-path no la recorte. */}
            <div className="absolute inset-0" style={{ filter: "drop-shadow(0 -2px 2px rgba(0,0,0,0.10))" }}>
              <div
                className="sobre-papel absolute inset-0 rounded-b-md"
                style={{
                  "--papel-angulo": "0deg",
                  clipPath: `polygon(0 100%, 50% ${ALTURA_SOLAPA - 3}%, 100% 100%)`,
                }}
              />
            </div>

            {/* Destinatario, manuscrito sobre el pliegue inferior */}
            <div className="absolute inset-x-0 bottom-0 flex h-[45%] items-center justify-center px-7 pt-5">
              <p className="sobre-destinatario px-2 py-1 text-center font-script">
                <span className="block text-[1.15rem] leading-none">{t("Para", "For")}:</span>
                <span className="mt-1 line-clamp-2 px-1 pb-1 text-[1.7rem] leading-[1.15] sm:text-[1.9rem]">
                  {nombre}
                </span>
              </p>
            </div>
          </div>

          {/* d) Sombra que la solapa proyecta sobre el bolsillo */}
          <div
            aria-hidden
            className="sobre-solapa-sombra sobre-pieza absolute inset-x-0 top-0"
            style={{
              height: `${ALTURA_SOLAPA + 4}%`,
              zIndex: 2,
              clipPath: "polygon(0 0, 100% 0, 50% 100%)",
              background: "linear-gradient(180deg, rgba(0,0,0,0.0) 60%, rgba(0,0,0,0.2) 100%)",
              filter: "blur(3px)",
              transform: "translate3d(0, 6px, 0)",
            }}
          />

          {/* e) Solapa. El marco da la perspectiva (con el punto de fuga en el
              centro del sobre), cae con el cuerpo y cambia de z-index al
              abrirse; dentro, la solapa solo gira. Caras frontal y trasera
              separadas para que Safari iOS no muestre la equivocada. */}
          <div
            className="sobre-solapa-marco sobre-pieza absolute inset-x-0 top-0"
            style={{
              height: `${ALTURA_SOLAPA}%`,
              zIndex: 4,
              perspective: "1200px",
              perspectiveOrigin: `50% ${(50 / ALTURA_SOLAPA) * 100}%`,
            }}
          >
            <div
              className="sobre-solapa absolute inset-0 origin-top"
              style={{
                transformStyle: "preserve-3d",
                WebkitTransformStyle: "preserve-3d",
                willChange: "transform",
              }}
            >
              {/* Cara frontal (papel) */}
              <div
                className="sobre-papel absolute inset-0"
                style={{
                  "--papel-angulo": "180deg",
                  clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                  backfaceVisibility: "hidden",
                  WebkitBackfaceVisibility: "hidden",
                }}
              />
              {/* Cara trasera (forro), ya girada 180º. Gira sobre su propio
                  centro, así que el triángulo va invertido para que coincida
                  con la cara frontal una vez girado. */}
              <div
                className="absolute inset-0"
                style={{
                  clipPath: "polygon(0 100%, 100% 100%, 50% 0)",
                  background: "linear-gradient(180deg, #b89a5e 0%, #cdb582 100%)",
                  transform: "rotateX(180deg)",
                  backfaceVisibility: "hidden",
                  WebkitBackfaceVisibility: "hidden",
                }}
              />
            </div>
          </div>

          {/* Lacre: centrado exactamente en el vértice de la solapa */}
          <div
            className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ top: `${ALTURA_SOLAPA}%`, zIndex: 5 }}
          >
            <SelloLacre />
          </div>
        </div>
      </button>

      <p className="sobre-texto relative mt-10 animate-pulse text-center text-xs tracking-luxe text-grafito uppercase">
        {t("Toca o desliza hacia arriba para abrir", "Tap or swipe up to open")}
      </p>
    </div>
  );
}
