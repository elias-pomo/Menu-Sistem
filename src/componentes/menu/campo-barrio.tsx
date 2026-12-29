import { formatearPesos } from "@/lib/dinero";
import { buscarZona, zonaUnica, type ZonaEnvio } from "@/modulos/pedidos/envio";

/** Barrio de la entrega: lista con el costo de cada uno si el local cobra por zona; si no, texto libre. */
export function CampoBarrio({
  zonas,
  barrio,
  onCambiar,
  whatsapp,
  className,
  invalido,
  idError,
}: {
  zonas: readonly ZonaEnvio[];
  barrio: string;
  onCambiar: (barrio: string) => void;
  whatsapp: string | null;
  className: string;
  invalido: boolean;
  idError: string;
}) {
  const accesible = { "aria-invalid": invalido || undefined, "aria-describedby": invalido ? idError : undefined };
  const cobertura = zonaUnica(zonas);
  if (zonas.length === 0 || cobertura) {
    return (
      <label className="block">
        <span className="text-[14px] font-medium text-tinta">Barrio</span>
        <input value={barrio} onChange={(e) => onCambiar(e.target.value)} autoComplete="address-level3" maxLength={60} className={className} {...accesible} />
        {cobertura && <span className="mt-1.5 block text-[14px] text-tinta-suave">Hacemos envíos en {cobertura.name}.</span>}
      </label>
    );
  }
  const elegida = buscarZona(zonas, { neighborhood: barrio });
  return (
    <div>
      <label className="block">
        <span className="text-[14px] font-medium text-tinta">Barrio</span>
        <select value={elegida?.id ?? ""} onChange={(e) => onCambiar(zonas.find((z) => z.id === e.target.value)?.name ?? "")} className={className} {...accesible}>
          <option value="" disabled>
            Elegí tu barrio
          </option>
          {zonas.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name} · {z.feeCents ? formatearPesos(z.feeCents) : "Sin cargo"}
            </option>
          ))}
        </select>
      </label>
      <p className="mt-1.5 text-[14px] text-tinta-suave">
        ¿No está tu barrio?{" "}
        {whatsapp ? (
          <a href={`https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent("Hola, ¿hacen envíos a mi barrio?")}`} target="_blank" rel="noopener noreferrer" className="font-medium text-tinta underline underline-offset-4">
            Preguntale al local
          </a>
        ) : (
          "Preguntale al local."
        )}
      </p>
    </div>
  );
}
