"use client";
import { useEffect, useState } from "react";

/** Registra el service worker (necesario para instalar la app). */
export function RegistrarSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

/** Botón "Instalar app": en Android/Chrome abre el diálogo; en iPhone explica cómo hacerlo. */
export function InstalarApp({ claro }: { claro?: boolean }) {
  const [evento, setEvento] = useState<any>(null);
  const [ios, setIos] = useState(false);
  const [instalada, setInstalada] = useState(true);
  const [ayuda, setAyuda] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
    setInstalada(standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const h = (e: Event) => { e.preventDefault(); setEvento(e); };
    window.addEventListener("beforeinstallprompt", h);
    window.addEventListener("appinstalled", () => setInstalada(true));
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);

  if (instalada || (!evento && !ios)) return null;

  return (
    <>
      <button
        type="button"
        className={`btn ${claro ? "oro" : "sec"} instalar`}
        onClick={async () => {
          if (evento) { evento.prompt(); await evento.userChoice; setEvento(null); }
          else setAyuda(true);
        }}
      >
        📲 Instalar app en el celular
      </button>
      {ayuda && (
        <div className="hoja-fondo" onClick={() => setAyuda(false)}>
          <div className="hoja" onClick={(e) => e.stopPropagation()}>
            <h2>Instalar en iPhone</h2>
            <ol style={{ paddingLeft: 20, lineHeight: 1.8, margin: "0 0 14px" }}>
              <li>Abra esta página en <b>Safari</b>.</li>
              <li>Toque el botón <b>Compartir</b> (el cuadro con la flecha hacia arriba ⬆️).</li>
              <li>Elija <b>“Agregar a inicio”</b> y luego <b>Agregar</b>.</li>
            </ol>
            <button className="btn" onClick={() => setAyuda(false)}>Entendido</button>
          </div>
        </div>
      )}
    </>
  );
}
