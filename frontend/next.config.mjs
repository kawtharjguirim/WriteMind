/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Genere un dossier .next/standalone auto-suffisant (serveur node minimal
  // + seulement les deps reellement utilisees) — evite d'embarquer tout
  // node_modules dans l'image Docker finale.
  output: "standalone",
};

export default nextConfig;
