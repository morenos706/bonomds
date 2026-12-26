"use client";
import { useRef, useState } from "react";

export function EditorPlantilla({ nombre, titulo, ayuda, inicial, ejemplo, variables }: {
  nombre: string; titulo: string; ayuda: string; inicial: string;
  ejemplo: Record<string, string>; variables: [string, string][];
}) {
  const [texto, setTexto] = useState(inicial);
  const ref = useRef<HTMLTextAreaElement>(null);
  const vista = texto.replace(/\{(\w+)\}/g, (m, k) => (k in ejemplo ? ejemplo[k] : m));

  function insertar(v: string) {
    const el = ref.current;
    if (!el) return;
    const i = el.selectionStart ?? texto.length, j = el.selectionEnd ?? texto.length;
    const nuevo = texto.slice(0, i) + v + texto.slice(j);
    setTexto(nuevo);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(i + v.length, i + v.length); });
  }

  return (
    <div className="card plantilla" style={{ margin: 0 }}>
      <h2 style={{ marginBottom: 2 }}>{titulo}</h2>
      <p className="sub" style={{ margin: "0 0 10px", fontSize: ".85rem" }}>{ayuda}</p>
      <div className="grid g2">
        <label>Texto del mensaje
          <textarea ref={ref} name={nombre} rows={8} value={texto} onChange={(e) => setTexto(e.target.value)} required />
        </label>
        <div style={{ display: "grid", gap: 4, alignContent: "start" }}>
          <span style={{ fontSize: ".83rem", color: "var(--suave)", fontWeight: 600 }}>Vista previa (ejemplo)</span>
          <div className="vista">{vista}</div>
        </div>
      </div>
      <details style={{ marginTop: 8 }}>
        <summary style={{ fontSize: ".85rem" }}>Insertar dato</summary>
        <div className="vars" style={{ marginTop: 8 }}>
          {variables.map(([v, d]) => (
            <button type="button" key={v} onClick={() => insertar(v)} title={d} style={{ border: 0, background: "none", padding: 0, cursor: "pointer" }}>
              <code>{v}</code>
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
