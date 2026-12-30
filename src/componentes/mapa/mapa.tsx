"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { redondearUbicacion, type Ubicacion } from "@/lib/ubicacion";

/**
 * Mapa para marcar un punto: un toque pone el pin y arrastrándolo se ajusta. Se carga recién al abrir
 * el diálogo (Leaflet necesita `window`). Los mapas son de OpenStreetMap: el origen está en la CSP.
 */
const PIN = L.divIcon({
  className: "",
  iconSize: [40, 48],
  iconAnchor: [20, 46],
  html: '<svg width="40" height="48" viewBox="0 0 40 48" aria-hidden="true"><path d="M20 46C20 46 36 29.5 36 18A16 16 0 0 0 4 18C4 29.5 20 46 20 46Z" fill="#dc2626" stroke="#fff" stroke-width="2.5"/><circle cx="20" cy="18" r="6" fill="#fff"/></svg>',
});

export default function Mapa({
  centro,
  local,
  punto,
  onMarcar,
  onFalla,
}: {
  centro: Ubicacion;
  /** El local, como referencia para ubicarse. */
  local?: { nombre: string; punto: Ubicacion };
  punto: Ubicacion | null;
  onMarcar: (punto: Ubicacion) => void;
  onFalla: () => void;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const pin = useRef<L.Marker | null>(null);
  const avisos = useRef({ onMarcar, onFalla });
  useEffect(() => {
    avisos.current = { onMarcar, onFalla };
  });

  // Se arma una sola vez: después, el mapa lo mueve la persona.
  const inicial = useRef({ centro, local, punto });
  useEffect(() => {
    const { centro, local, punto } = inicial.current;
    const m = L.map(caja.current!, { zoomControl: false }).setView(punto ?? centro, punto ? 18 : 15);
    m.attributionControl.setPrefix(false);
    L.control.zoom({ position: "topright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(m);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    })
      .on("tileerror", () => avisos.current.onFalla())
      .addTo(m);
    if (local) {
      // En `shadowPane` para que el pin quede siempre por encima del cartel.
      const nombre = document.createElement("span");
      nombre.textContent = local.nombre;
      L.circleMarker(local.punto, { radius: 7, color: "#fff", weight: 2, fillColor: "#1c1917", fillOpacity: 1, interactive: false })
        .bindTooltip(nombre, { permanent: true, direction: "top", offset: [0, -6], pane: "shadowPane" })
        .addTo(m);
    }
    const marcar = (donde: Ubicacion) => avisos.current.onMarcar(redondearUbicacion(donde));
    m.on("click", (e) => marcar(e.latlng.wrap()));
    // Con teclado: las flechas mueven el mapa y Enter pone el pin en el centro.
    m.on("keydown", (e) => e.originalEvent.key === "Enter" && marcar(m.getCenter().wrap()));
    const tamano = new ResizeObserver(() => m.invalidateSize());
    tamano.observe(caja.current!);
    mapa.current = m;
    return () => {
      tamano.disconnect();
      m.remove();
      mapa.current = null;
      pin.current = null;
    };
  }, []);

  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    if (!punto) {
      pin.current?.remove();
      pin.current = null;
      return;
    }
    if (!pin.current) {
      const nuevo = L.marker(punto, { icon: PIN, draggable: true, keyboard: false, alt: "Pin" }).addTo(m);
      nuevo.on("dragend", () => avisos.current.onMarcar(redondearUbicacion(nuevo.getLatLng().wrap())));
      pin.current = nuevo;
    } else pin.current.setLatLng(punto);
    // Llegó de "Usar mi ubicación" y quedó afuera de la vista (o muy de lejos).
    if (!m.getBounds().contains(punto)) m.setView(punto, 18);
  }, [punto]);

  return <div ref={caja} role="application" aria-label="Mapa. Movelo con las flechas y tocá Enter para poner el pin en el centro." className="absolute inset-0 z-0 text-[13px]" />;
}
