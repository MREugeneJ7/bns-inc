"use client";

import { useEffect, useRef, useState } from "react";
import { PLACE_SUGGESTIONS } from "@/lib/geo";

type GeocodeResult = {
  ok?: boolean;
  name?: string;
  displayName?: string;
  lat?: number | null;
  lon?: number | null;
  country?: string | null;
  source?: string;
  virtual?: boolean;
  error?: string;
};

/**
 * Free-text place field with live geocoding. Anything the user types
 * ("La Orotava", "Williston, Dakota del Norte", "Ushuaia"…) is resolved
 * against OpenStreetMap/Photon/Open-Meteo and previewed with coordinates,
 * so they know the sass engine will be able to measure the distance.
 */
export function LocationField({
  name = "location",
  defaultValue = "",
  placeholder = "Ej. La Orotava, Williston, Tokio, Online…",
  className = "field",
}: {
  name?: string;
  defaultValue?: string;
  placeholder?: string;
  className?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [result, setResult] = useState<GeocodeResult | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const listId = useRef(`places-${Math.random().toString(36).slice(2, 8)}`).current;

  useEffect(() => {
    const query = value.trim();
    if (query.length < 3) {
      setResult(null);
      setState("idle");
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setState("loading");
      try {
        const response = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = (await response.json()) as GeocodeResult;
        if (!response.ok || data.ok === false) {
          setResult({ error: data.error ?? "No encontrado" });
          setState("error");
          return;
        }
        setResult(data);
        setState(data.lat === null || data.lat === undefined ? "error" : "done");
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        setResult({ error: "No se pudo geocodificar (¿sin red?)" });
        setState("error");
      }
    }, 450);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [value]);

  return (
    <div>
      <input
        name={name}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        list={listId}
        maxLength={80}
        placeholder={placeholder}
        autoComplete="off"
        className={className}
      />
      <datalist id={listId}>
        {PLACE_SUGGESTIONS.map((place) => (
          <option key={place} value={place} />
        ))}
      </datalist>

      <p
        className={`mt-1 min-h-[1rem] text-[11px] leading-snug ${
          state === "done" ? "text-emerald-300/90" : state === "error" ? "text-amber-300/90" : "text-white/35"
        }`}
      >
        {state === "idle" && "Escribe cualquier lugar del mundo: lo geocodifico para medir la distancia a tu zona común."}
        {state === "loading" && <span className="inline-flex items-center gap-1.5"><Spinner /> Buscando coordenadas…</span>}
        {state === "done" && result && !result.virtual && (
          <>
            📍 {result.displayName || result.name} ·{" "}
            <span className="num font-mono">
              {Number(result.lat).toFixed(3)}°, {Number(result.lon).toFixed(3)}°
            </span>
            {result.country ? ` · ${result.country}` : ""}{" "}
            <span className="text-white/30">({result.source})</span>
          </>
        )}
        {state === "done" && result?.virtual && "🌐 Compra online: no cuenta como desplazamiento (pero sí como gasto)."}
        {state === "error" && (
          <>
            ⚠️ {result?.error ?? "Sin coordenadas"} — guardo el nombre igualmente, pero no podré medir km.
          </>
        )}
      </p>
    </div>
  );
}

function Spinner() {
  return <span className="inline-block h-2.5 w-2.5 animate-spin rounded-full border border-white/25 border-t-emerald-300" />;
}
