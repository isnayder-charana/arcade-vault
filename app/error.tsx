"use client"; // Error boundaries must be Client Components

import Link from "next/link";
import { useEffect, useTransition } from "react";

// Fallback de los errores de lectura (catálogo, ranking). "TILT" es el aviso
// que da una máquina arcade cuando detecta un fallo y detiene la partida.
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const [retrying, startRetry] = useTransition();
  const digest =
    error instanceof Error && "digest" in error
      ? String((error as Error & { digest?: string }).digest ?? "")
      : "";

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="av-tilt" role="alert" aria-labelledby="tilt-title">
      <div className="tilt-screen">
        <p className="tilt-word pixel" aria-hidden="true" data-text="TILT">
          TILT
        </p>
        <h1 id="tilt-title" className="tilt-title pixel">
          LA BÓVEDA NO RESPONDE
        </h1>
        <p className="tilt-body">
          No hemos podido cargar los juegos ni las puntuaciones. Suele ser un
          corte momentáneo: vuelve a intentarlo en unos segundos.
        </p>
        <div className="tilt-actions">
          <button
            type="button"
            className="btn lg magenta"
            disabled={retrying}
            onClick={() => startRetry(() => retry())}
          >
            {retrying ? "REINTENTANDO…" : "REINTENTAR"}
          </button>
          <Link href="/" className="btn lg ghost">
            IR AL INICIO
          </Link>
        </div>
        {digest && <p className="tilt-ref">Referencia del error: {digest}</p>}
      </div>
    </section>
  );
}
