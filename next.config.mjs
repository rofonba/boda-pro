import { existsSync } from "node:fs";

// Textura opcional del papel del sobre. Se comprueba al compilar: si el
// archivo existe en public/textures/, SobreAnimacion la usa; si no, se queda
// con el degradado de papel de algodón y no se pide ningún archivo que falte.
const TEXTURA_PAPEL = "/textures/papel-algodon.webp";

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_TEXTURA_PAPEL: existsSync(`./public${TEXTURA_PAPEL}`) ? TEXTURA_PAPEL : "",
  },
};

export default nextConfig;
