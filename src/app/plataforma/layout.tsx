import type { Metadata, Viewport } from "next";
import { fuentesPlataforma } from "@/componentes/plataforma/fuentes";

export const metadata: Metadata = {
  title: { default: "Plataforma", template: "%s · Plataforma" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#e6ebee" };

export default function LayoutPlataforma({ children }: LayoutProps<"/plataforma">) {
  return <div className={`plataforma ${fuentesPlataforma}`}>{children}</div>;
}
