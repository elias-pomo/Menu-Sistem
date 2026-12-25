"use client";

import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import { QUIERO_PROBAR } from "./contacto";

const INCLUYE = [
  { titulo: "Tu menú", renglones: ["Con tu logo, tus colores y tu estilo", "Fotos, opciones y precios al día", "Carga de productos desde Excel"] },
  { titulo: "Tus pedidos", renglones: ["Aviso con sonido y en el celular", "Seguimiento para tu cliente", "Mensajes de WhatsApp ya redactados"] },
  { titulo: "Tu negocio", renglones: ["Ventas y productos más pedidos", "Stock y cupones de descuento", "Usuarios para tu equipo"] },
  { titulo: "Con vos", renglones: ["Soporte por WhatsApp", "Ajustes chicos a tu medida"] },
];

/** El abono sale impreso como una comanda. Sin animaciones, el ticket está entero y quieto. */
export function Precio() {
  const raiz = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = raiz.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let vigente = true;
    let parar: (() => void) | undefined;
    import("./impresion")
      .then(({ montarImpresion }) => {
        if (vigente) parar = montarImpresion(el);
      })
      .catch((e) => console.error("No se pudo cargar la animación", e));
    return () => {
      vigente = false;
      parar?.();
    };
  }, []);

  return (
    <section id="precio" ref={raiz} className="lp-precio">
      <div className="lp-oferta">
        <h2>
          Todo incluido por <span className="lp-junto">$ 30.000</span> al mes.
        </h2>
        <p>El mismo precio para cualquier rubro, con el primer mes gratis y sin comisión por pedido.</p>
        <a href={QUIERO_PROBAR} target="_blank" rel="noopener" className="lp-cta">
          Empezar por WhatsApp
        </a>
        <dl className="lp-promesas">
          <div data-p="soporte">
            <dt>Soporte directo</dt>
            <dd>Escribís por WhatsApp y te responde quien hizo el sistema.</dd>
          </div>
          <div data-p="medida">
            <dt>Ajustes a tu medida</dt>
            <dd>¿Tu negocio trabaja distinto? Los ajustes chicos entran en el abono. Si hace falta algo nuevo, te pasamos el precio antes.</dd>
          </div>
        </dl>
      </div>

      <div className="lp-rollo" data-p="rollo">
        <div className="lp-mostrador">
          <div className="lp-boca">
            <div className="lp-abono" data-p="papel">
              <div className="lp-abono-cabeza">
                <b>Ecovex Pedidos</b>
                <span>Abono mensual</span>
              </div>
              {INCLUYE.map((g) => (
                <div key={g.titulo} className="lp-abono-grupo">
                  <h3>{g.titulo}</h3>
                  <ul>
                    {g.renglones.map((r) => (
                      <li key={r} data-p="renglon">
                        {r}
                        <Check aria-label="incluido" strokeWidth={3} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <div className="lp-abono-total" data-p="renglon">
                <p>
                  Por mes <b className="lp-monto">$ 30.000</b>
                </p>
              </div>
              <span className="lp-sello" data-p="sello">
                Primer mes gratis
              </span>
            </div>
          </div>
          <div className="lp-impresora" aria-hidden>
            <i data-p="luz" />
          </div>
        </div>
      </div>
    </section>
  );
}
