"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorApi, llamarApi } from "@/componentes/panel/api";
import { useHidratado } from "@/componentes/use-hidratado";
import { pesosACentavos } from "@/lib/dinero";
import { cubreHasta, fechaCorta } from "@/modulos/plataforma/abono";
import { ContrasenaTemporal } from "./contrasena-temporal";
import { claseBoton, claseBotonSuave, claseCampo } from "./piezas";

/** Acciones de la ficha de un local. Cada una llama a la API y recarga los datos del servidor. */

const MEDIOS = ["Efectivo", "Transferencia", "Mercado Pago", "Otro"] as const;

function useAccion() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  async function ejecutar<T>(fn: () => Promise<T>): Promise<T | null> {
    setEnviando(true);
    setError("");
    setCampos({});
    try {
      const r = await fn();
      router.refresh();
      return r;
    } catch (err) {
      if (err instanceof ErrorApi) {
        setCampos(err.fields);
        setError(Object.keys(err.fields).length ? Object.values(err.fields)[0]! : err.message);
      } else setError("Ocurrió un error.");
      return null;
    } finally {
      setEnviando(false);
    }
  }
  return { error, campos, enviando, ejecutar };
}

function MensajeError({ texto }: { texto: string }) {
  return texto ? (
    <p role="alert" className="text-sm font-medium text-pf-mal">
      {texto}
    </p>
  ) : null;
}

export function RegistrarPago({ id, paidUntil, abonoMensual, hoy }: { id: string; paidUntil: string | null; abonoMensual: number; hoy: string }) {
  const hidratado = useHidratado();
  const { error, enviando, ejecutar } = useAccion();
  const [abierto, setAbierto] = useState(false);
  const [meses, setMeses] = useState(1);
  const [fecha, setFecha] = useState(hoy);
  const [monto, setMonto] = useState(abonoMensual > 0 ? String(abonoMensual / 100) : "");
  if (!abierto) {
    return (
      <button type="button" className={claseBoton} disabled={!hidratado} onClick={() => setAbierto(true)}>
        Registrar pago
      </button>
    );
  }
  const valida = /^\d{4}-\d{2}-\d{2}$/.test(fecha);
  return (
    <form
      method="post"
      className="flex flex-col gap-4 rounded-2xl border border-pf-linea bg-pf-fondo/60 p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        const centavos = pesosACentavos(monto);
        if (!centavos) return;
        const ok = await ejecutar(() =>
          llamarApi("POST", `/api/v1/platform/businesses/${id}/payments`, { amountCents: centavos, paidOn: fecha, method: d.get("medio"), months: meses, note: String(d.get("nota") || "") || null }),
        );
        if (ok) setAbierto(false);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Monto, en pesos</span>
          <input value={monto} onChange={(e) => setMonto(e.target.value)} inputMode="decimal" required className={claseCampo} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Fecha del pago</span>
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required className={claseCampo} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Cómo pagó</span>
          <select name="medio" className={claseCampo} defaultValue="Transferencia">
            {MEDIOS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Meses que cubre</span>
          <input
            type="number"
            min={1}
            max={24}
            value={meses}
            onChange={(e) => {
              const n = Math.min(24, Math.max(1, Number(e.target.value) || 1));
              setMeses(n);
              if (abonoMensual > 0) setMonto(String((abonoMensual * n) / 100));
            }}
            className={claseCampo}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="font-medium">
          Nota <span className="font-normal text-pf-suave">Opcional</span>
        </span>
        <input name="nota" maxLength={200} className={claseCampo} />
      </label>
      {valida && (
        <p className="text-sm">
          Queda pago hasta el <strong className="font-semibold">{fechaCorta(cubreHasta(paidUntil, fecha, meses))}</strong>
          {paidUntil && paidUntil < fecha && <span className="text-pf-suave"> (sigue desde el {fechaCorta(paidUntil)}, el último día pago)</span>}.
        </p>
      )}
      <MensajeError texto={error} />
      <div className="flex gap-2">
        <button type="submit" disabled={enviando || !pesosACentavos(monto)} className={claseBoton}>
          {enviando ? "Guardando…" : "Guardar pago"}
        </button>
        <button type="button" className={claseBotonSuave} onClick={() => setAbierto(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function EditarAbono({ id, planName, monthlyFeeCents, paidUntil }: { id: string; planName: string; monthlyFeeCents: number; paidUntil: string | null }) {
  const hidratado = useHidratado();
  const { error, enviando, ejecutar } = useAccion();
  const [abierto, setAbierto] = useState(false);
  if (!abierto) {
    return (
      <button type="button" className={claseBotonSuave} disabled={!hidratado} onClick={() => setAbierto(true)}>
        Cambiar plan o fecha
      </button>
    );
  }
  return (
    <form
      method="post"
      className="flex flex-col gap-4 rounded-2xl border border-pf-linea bg-pf-fondo/60 p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        const fee = pesosACentavos(String(d.get("abono") || "0"));
        if (fee === null) return;
        const hasta = String(d.get("hasta") || "");
        const ok = await ejecutar(() => llamarApi("PATCH", `/api/v1/platform/businesses/${id}`, { planName: d.get("plan"), monthlyFeeCents: fee, paidUntil: hasta || null }));
        if (ok) setAbierto(false);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Plan</span>
          <input name="plan" defaultValue={planName} required maxLength={40} className={claseCampo} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Por mes, en pesos</span>
          <input name="abono" defaultValue={monthlyFeeCents / 100} inputMode="decimal" className={claseCampo} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Pago hasta</span>
          <input name="hasta" type="date" defaultValue={paidUntil ?? ""} className={claseCampo} />
        </label>
      </div>
      <p className="text-sm text-pf-suave">La fecha se corrige a mano solo si hubo un error: los pagos la corren solos.</p>
      <MensajeError texto={error} />
      <div className="flex gap-2">
        <button type="submit" disabled={enviando} className={claseBoton}>
          {enviando ? "Guardando…" : "Guardar"}
        </button>
        <button type="button" className={claseBotonSuave} onClick={() => setAbierto(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function Suspension({ id, suspendido, nombre }: { id: string; suspendido: boolean; nombre: string }) {
  const hidratado = useHidratado();
  const { error, enviando, ejecutar } = useAccion();
  const [confirmando, setConfirmando] = useState(false);
  if (suspendido) {
    return (
      <div className="flex flex-col gap-2">
        <button type="button" disabled={enviando || !hidratado} className={claseBoton} onClick={() => ejecutar(() => llamarApi("POST", `/api/v1/platform/businesses/${id}/suspension`, { suspended: false }))}>
          {enviando ? "Reactivando…" : "Reactivar el local"}
        </button>
        <MensajeError texto={error} />
      </div>
    );
  }
  if (!confirmando) {
    return (
      <button type="button" disabled={!hidratado} className={`${claseBotonSuave} border-pf-mal/40 text-pf-mal`} onClick={() => setConfirmando(true)}>
        Suspender el local
      </button>
    );
  }
  return (
    <form
      method="post"
      className="flex flex-col gap-3 rounded-2xl border border-pf-mal/30 bg-white p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const motivo = String(new FormData(e.currentTarget).get("motivo") || "") || null;
        const ok = await ejecutar(() => llamarApi("POST", `/api/v1/platform/businesses/${id}/suspension`, { suspended: true, reason: motivo }));
        if (ok) setConfirmando(false);
      }}
    >
      <p>
        <strong className="font-semibold">¿Suspender {nombre}?</strong> El menú se va a seguir viendo, pero no va a tomar pedidos nuevos. El local puede
        atender los que ya tiene y ve un aviso en su panel.
      </p>
      <label className="flex flex-col gap-1.5">
        <span className="font-medium">
          Motivo <span className="font-normal text-pf-suave">Solo lo ves vos</span>
        </span>
        <input name="motivo" maxLength={200} placeholder="Abono de noviembre sin pagar" className={claseCampo} />
      </label>
      <MensajeError texto={error} />
      <div className="flex gap-2">
        <button type="submit" disabled={enviando} className={`${claseBoton} bg-pf-mal`}>
          {enviando ? "Suspendiendo…" : "Suspender"}
        </button>
        <button type="button" className={claseBotonSuave} onClick={() => setConfirmando(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function BlanquearContrasena({ id, usuario, nombreLocal }: { id: string; usuario: { id: string; name: string }; nombreLocal: string }) {
  const hidratado = useHidratado();
  const { error, enviando, ejecutar } = useAccion();
  const [confirmando, setConfirmando] = useState(false);
  const [resultado, setResultado] = useState<{ email: string; temporaryPassword: string } | null>(null);
  if (resultado) return <ContrasenaTemporal email={resultado.email} contrasena={resultado.temporaryPassword} nombreLocal={nombreLocal} />;
  if (!confirmando) {
    return (
      <button type="button" disabled={!hidratado} className="text-sm font-medium text-pf-sello underline-offset-2 hover:underline" onClick={() => setConfirmando(true)}>
        Contraseña nueva
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-pf-fondo/70 p-3">
      <p className="text-sm">
        ¿Darle una contraseña temporal nueva a {usuario.name}? Se cierran sus sesiones abiertas y el dueño lo ve en su historial.
      </p>
      <MensajeError texto={error} />
      <div className="flex gap-2">
        <button
          type="button"
          disabled={enviando}
          className={`${claseBoton} h-10 px-4 text-sm`}
          onClick={async () => {
            const r = await ejecutar(() => llamarApi<{ email: string; temporaryPassword: string }>("POST", `/api/v1/platform/businesses/${id}/users/${usuario.id}/password-reset`));
            if (r) setResultado(r);
          }}
        >
          {enviando ? "Generando…" : "Sí, generar"}
        </button>
        <button type="button" className={`${claseBotonSuave} h-10 px-4 text-sm`} onClick={() => setConfirmando(false)}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

