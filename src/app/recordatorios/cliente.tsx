"use client";
import { useFormStatus } from "react-dom";

export function MarcarTodos() {
  return (
    <input
      type="checkbox"
      title="Marcar todos"
      defaultChecked
      style={{ width: "auto" }}
      onChange={(e) => {
        const form = e.currentTarget.form;
        form?.querySelectorAll<HTMLInputElement>('input[name="bono"]:not(:disabled)').forEach((c) => (c.checked = e.currentTarget.checked));
      }}
    />
  );
}

export function BotonEnviar({ deshabilitado }: { deshabilitado: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      className="btn oro"
      disabled={deshabilitado || pending}
      onClick={(e) => {
        const n = e.currentTarget.form?.querySelectorAll('input[name="bono"]:checked').length ?? 0;
        if (!confirm(`¿Enviar el recordatorio por WhatsApp a ${n} persona(s)?`)) e.preventDefault();
      }}
    >
      {pending ? "Enviando…" : "Enviar WhatsApp a seleccionados"}
    </button>
  );
}
