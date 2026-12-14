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
 * El sobre ocupa toda la pantalla, de borde a borde, e InvitacionCompacta
 * espera debajo con todo oculto. Al abrirlo (toque o deslizar hacia arriba):
 *
 *  1. el lacre se hunde y se despega, la solapa gira, la tarjeta sale y el
 *     sobre entero cae fuera de la pantalla;
 *  2. la tarjeta lleva dentro una copia exacta de la cabecera de la invitación
 *     y viaja hasta colocarse justo encima de la real (se mide en `abrir`);
 *  3. su papel se funde con el fondo y avisa a la página (`onRevelar`) para
 *     que los bloques entren en cascada;
 *  4. se desmonta (`onFin`) y la cabecera real aparece en ese mismo render:
 *     como ambas coinciden píxel a píxel, el relevo no se ve.
 *
 * La coreografía es una sola clase (.sobre-abriendo) que dispara animaciones
 * de transform/opacity en globals.css; aquí solo hay dos temporizadores. La
 * geometría (vértice de la solapa, pliegues, tamaño del lacre) también vive
 * en globals.css, en variables que cambian entre vertical y horizontal.
 * Con prefers-reduced-motion no hay movimiento: un fundido corto y listo.
 *
 * Construcción (de atrás hacia delante): forro → tarjeta → bolsillo delantero
 * (pliegues izquierdo, derecho e inferior, destinatario manuscrito y pastilla
 * de ayuda) → sombra de la solapa → solapa (con cara trasera propia para el
 * giro 3D) → lacre. El papel es crema fijo de día y de noche.
 */

// ── Paleta fija del sobre ───────────────────────────────────────────────────
const ORO = "#c8aa6e";
const ORO_OSCURO = "#9c7d45";

// ── Tiempos (ms). Deben coincidir con las animaciones de globals.css ───────
const REVELAR = 2000; // la tarjeta ya está arriba: empieza la cascada
const FIN = 3000; // todo ha terminado: se desmonta el sobre
const FUNDIDO_REDUCIDO = 400; // con movimiento reducido
const UMBRAL_DESLIZAR = 36; // px hacia arriba para abrir con el dedo

const claveSesion = (id) => `sobre_abierto_${id}`;

// El pliegue inferior es un triángulo y el nombre va a mano y grande: los
// nombres medios y largos (parejas, familias) se escriben algo más contenidos
// para no llegar a las costuras. Los cuerpos están en globals.css.
const largoDestinatario = (nombre = "") =>
  nombre.length > 24 ? "largo" : nombre.length > 16 ? "medio" : undefined;

// ── Sello de lacre en oro antiguo (SVG) ───────────────────────────────────────
// Cera vertida de borde irregular, cuenco prensado en el centro y, en
// relieve, dos ramas de laurel (arriba y abajo) y el monograma "C & R".

// Contorno orgánico de la cera
const CERA =
  "M50 3.5c9-2 17.5 1.5 24.500 6.500 7.500 5.500 15.500 10.500 19.500 20 3.500 9-.5 18.500-1.500 27.500s3 18.500-3 26c-6 7.500-16.500 9.500-25.500 11.500s-18.500 5-27.500 1-13.500-13.500-19.500-21.500S2.500 56 3.500 46.500 10.500 29 16.500 22 41 5.500 50 3.500z";

// Laurel: cuatro ramas (dos arriba, dos abajo) que nacen en los lados y se
// encuentran en el centro. Cada nudo lleva dos hojas abiertas en V.
const RADIO_LAUREL = 27;
const HOJA = "M0 0C2.200-2 5.400-2 7.400 0 5.400 2 2.200 2 0 0z";
const HOJAS = [];
for (const centro of [-90, 90]) {
  for (const lado of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const angulo = centro + lado * (62 - k * 15); // del lado hacia el centro
      const rad = (angulo * Math.PI) / 180;
      const x = 50 + RADIO_LAUREL * Math.cos(rad);
      const y = 50 + RADIO_LAUREL * Math.sin(rad);
      const tangente = angulo - lado * 90; // dirección de crecimiento
      for (const apertura of [-32, 32]) {
        HOJAS.push(`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${tangente + apertura})`);
      }
    }
  }
}
const punto = (grados) => {
  const rad = (grados * Math.PI) / 180;
  return `${(50 + RADIO_LAUREL * Math.cos(rad)).toFixed(2)} ${(50 + RADIO_LAUREL * Math.sin(rad)).toFixed(2)}`;
};
const TALLOS = [
  `M${punto(-156)}A${RADIO_LAUREL} ${RADIO_LAUREL} 0 0 1 ${punto(-24)}`,
  `M${punto(24)}A${RADIO_LAUREL} ${RADIO_LAUREL} 0 0 1 ${punto(156)}`,
];

function SelloLacre() {
  return (
    <div className="sobre-sello sobre-pieza">
      <svg viewBox="0 0 100 100" className="block h-full w-full overflow-visible" aria-hidden>
        <defs>
          {/* Cera: luz arriba a la izquierda, sombra abajo a la derecha */}
          <radialGradient id="lacre-cera" cx="34%" cy="28%" r="85%">
            <stop offset="0%" stopColor="#f3e2b0" />
            <stop offset="22%" stopColor="#e4c983" />
            <stop offset="52%" stopColor="#c6a253" />
            <stop offset="80%" stopColor="#b48d3e" />
            <stop offset="100%" stopColor="#7c5d1e" />
          </radialGradient>
          {/* Cuenco prensado: algo más oscuro y con la luz invertida */}
          <radialGradient id="lacre-cuenco" cx="62%" cy="68%" r="75%">
            <stop offset="0%" stopColor="#c9a658" />
            <stop offset="60%" stopColor="#b48d3e" />
            <stop offset="100%" stopColor="#99772e" />
          </radialGradient>
          <linearGradient id="lacre-canto" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(92,66,16,0.85)" />
            <stop offset="50%" stopColor="rgba(92,66,16,0.2)" />
            <stop offset="100%" stopColor="rgba(255,244,210,0.7)" />
          </linearGradient>
          <linearGradient id="lacre-brillo" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(255,255,255,0)" />
            <stop offset="50%" stopColor="rgba(255,250,230,0.42)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
          <clipPath id="lacre-clip">
            <path d={CERA} />
          </clipPath>
          {/* Motivo en relieve: se pinta tres veces (sombra, luz y cuerpo) */}
          <g id="lacre-motivo">
            {TALLOS.map((d) => (
              <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
            ))}
            {HOJAS.map((transform) => (
              <path key={transform} d={HOJA} transform={transform} fill="currentColor" />
            ))}
            <circle cx="50" cy={50 - RADIO_LAUREL} r="1.3" fill="currentColor" />
            <circle cx="50" cy={50 + RADIO_LAUREL} r="1.3" fill="currentColor" />
            <text
              x="50"
              y="57.5"
              textAnchor="middle"
              fontFamily="var(--font-pinyon), cursive"
              fontSize="23"
              letterSpacing="-0.6"
              fill="currentColor"
            >
              C&amp;R
            </text>
          </g>
        </defs>

        {/* Cera vertida y su reborde grueso */}
        <path d={CERA} fill="url(#lacre-cera)" />
        <path d={CERA} fill="none" stroke="rgba(255,246,215,0.5)" strokeWidth="1.1" />
        <path d={CERA} fill="none" stroke="rgba(92,66,16,0.45)" strokeWidth="0.6" transform="translate(0.5 0.6)" />

        {/* Cuenco prensado por el cuño */}
        <circle cx="50" cy="50" r="37" fill="url(#lacre-cuenco)" />
        <circle cx="50" cy="50" r="37" fill="none" stroke="url(#lacre-canto)" strokeWidth="1.8" />
        <circle cx="50" cy="50" r="34.2" fill="none" stroke="rgba(255,244,210,0.22)" strokeWidth="0.5" />

        {/* Laurel y monograma en relieve */}
        <use href="#lacre-motivo" transform="translate(0.6 0.8)" style={{ color: "rgba(100,72,18,0.9)" }} />
        <use href="#lacre-motivo" transform="translate(-0.45 -0.55)" style={{ color: "rgba(255,248,222,0.75)" }} />
        <use href="#lacre-motivo" style={{ color: "#d2b064" }} />

        {/* Brillo especular que recorre el sello en reposo */}
        <g clipPath="url(#lacre-clip)">
          <rect className="sello-brillo" x="-20" y="-10" width="30" height="120" fill="url(#lacre-brillo)" />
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
      className={`sobre fixed inset-0 z-50 touch-none overflow-hidden select-none ${
        abriendo ? "sobre-abriendo" : ""
      } ${fase === "cerrando" ? "sobre-cerrando" : ""}`}
    >
      {/* El sobre entero es el botón: vale tocar el lacre o el papel. No lleva
          transform propio: cada pieza es hermana de las demás y su z-index
          decide el orden, de modo que la tarjeta sale de DENTRO del bolsillo
          y por delante de la solapa ya abierta. */}
      <button
        type="button"
        onClick={abrir}
        disabled={fase !== "cerrado"}
        aria-label={t("Abrir el sobre", "Open the envelope")}
        className="absolute inset-0 block h-full w-full cursor-pointer touch-none outline-none disabled:cursor-default"
      >
        {/* a) Forro interior: champán oscuro */}
        <div
          className="sobre-cuerpo sobre-pieza absolute inset-0"
          style={{
            zIndex: 0,
            background: "linear-gradient(170deg, #cdb582 0%, #b89a5e 45%, #a98a4f 100%)",
            boxShadow: "inset 0 24px 40px -18px rgba(0,0,0,0.4)",
          }}
        />

        {/* b) Tarjeta interior. Tres capas: el papel (se funde al final) y la
            cabecera de la invitación por duplicado (tinta → tema). Va en la
            mitad alta para que, al girar la solapa, el monograma asome por
            la V del bolsillo. */}
        <div
          className="sobre-tarjeta sobre-pieza absolute inset-x-0 top-[10%] bottom-[40%] mx-auto w-[min(84vw,34rem)]"
          style={{ zIndex: 1 }}
        >
          <div
            aria-hidden
            className="sobre-tarjeta-papel sobre-papel sobre-pieza absolute inset-0 rounded-[4px]"
            style={{
              boxShadow:
                "0 22px 36px -18px rgba(0,0,0,0.4), 0 1px 2px rgba(0,0,0,0.14), inset 0 0 0 1px rgba(255,255,255,0.85)",
            }}
          >
            {/* Doble filete dorado */}
            <span
              className="absolute inset-3 rounded-[2px]"
              style={{ boxShadow: `0 0 0 1px ${ORO}, inset 0 0 0 1px rgba(200,170,110,0.55)` }}
            />
            <span
              className="absolute inset-[18px] rounded-[1px]"
              style={{ boxShadow: `0 0 0 0.5px ${ORO_OSCURO}` }}
            />
          </div>

          {/* Copia de la cabecera, centrada en la tarjeta y con la misma caja
              que la página para que parta las líneas igual. Empieza reducida
              (cabe en la tarjeta) y llega a tamaño real. */}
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
          <div className="sobre-papel sobre-pliegue-izq absolute inset-0" style={{ "--papel-angulo": "100deg" }} />
          <div className="sobre-papel sobre-pliegue-der absolute inset-0" style={{ "--papel-angulo": "260deg" }} />
          <div className="sobre-sombra-pliegue absolute inset-0">
            <div className="sobre-papel sobre-pliegue-inf absolute inset-0" style={{ "--papel-angulo": "0deg" }} />
          </div>

          {/* Destinatario, manuscrito sobre el pliegue inferior */}
          <div className="sobre-destinatario-zona">
            <p
              className="sobre-destinatario text-center font-script"
              data-largo={largoDestinatario(nombre)}
            >
              <span className="sobre-destinatario-para block leading-none">{t("Para", "For")}:</span>
              <span className="sobre-destinatario-nombre mt-1 line-clamp-3 px-1 pb-1 leading-[1.12]">
                {nombre}
              </span>
            </p>
          </div>

          {/* Pastilla de ayuda */}
          <div className="sobre-pastilla-zona flex justify-center px-4">
            <span
              className="rounded-full px-5 py-2.5 font-sans text-[0.62rem] font-medium tracking-[0.24em] whitespace-nowrap uppercase"
              style={{
                backgroundColor: "#f7f4ee",
                color: "#5a564d",
                boxShadow:
                  "0 0 0 1px rgba(60,45,20,0.06), 0 1px 2px rgba(60,45,20,0.1), 0 8px 18px -10px rgba(60,45,20,0.35)",
              }}
            >
              {t("Toca el sello para abrir", "Tap the seal to open")}
            </span>
          </div>
        </div>

        {/* d) Sombra que la solapa proyecta sobre el bolsillo */}
        <div
          aria-hidden
          className="sobre-solapa-sombra sobre-triangulo sobre-pieza absolute inset-x-0 top-0"
          style={{ zIndex: 2 }}
        />

        {/* e) Solapa. El marco da la perspectiva, cae con el cuerpo y cambia
            de z-index al abrirse; dentro, la solapa solo gira. Caras frontal
            y trasera separadas para que Safari iOS no muestre la equivocada. */}
        <div className="sobre-solapa-marco sobre-pieza absolute inset-x-0 top-0" style={{ zIndex: 4 }}>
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
              className="sobre-papel sobre-triangulo absolute inset-0"
              style={{
                "--papel-angulo": "180deg",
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

        {/* Lacre: centrado en el vértice de la solapa (.sobre-sello-ancla) */}
        <div className="sobre-sello-ancla" style={{ zIndex: 5 }}>
          <SelloLacre />
        </div>
      </button>
    </div>
  );
}
