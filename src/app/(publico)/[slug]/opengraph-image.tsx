import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { textoSobre } from "@/lib/color";
import { obtenerMenuPublico } from "@/modulos/menu";

/** Vista previa cuando el local comparte su link por WhatsApp o Instagram: su nombre sobre su color. */
export const alt = "Hacé tu pedido online";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const menu = await obtenerMenuPublico((await params).slug);
  const letra = await readFile(join(process.cwd(), "assets/fonts/bricolage-grotesque-800.ttf"));
  const fondo = menu?.business.primaryColor ?? "#0e2b24";
  const color = textoSobre(fondo);
  const nombre = menu?.business.name ?? "Ecovex Pedidos";
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: "72px 80px", background: fondo, color, fontFamily: "Bricolage" }}>
        <div style={{ display: "flex", fontSize: nombre.length > 24 ? 100 : 136, lineHeight: 0.98, letterSpacing: -4 }}>{nombre}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          {menu?.business.address && <div style={{ display: "flex", fontSize: 36 }}>{menu.business.address}</div>}
          <div style={{ display: "flex", alignSelf: "flex-start", borderRadius: 99, padding: "18px 40px", background: color, color: fondo, fontSize: 40 }}>
            {menu?.repairs ? "Mirá el catálogo y pedí tu reparación" : "Mirá el menú y hacé tu pedido"}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Bricolage", data: letra, weight: 800, style: "normal" }] },
  );
}
