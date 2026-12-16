import { stages } from "../data/stages";

export default function Bootstrap() {
  return (
    <section id="bootstrap" className="scroll-mt-20 border-b border-slate-300 bg-[#f4f1ea]">
      <div className="mx-auto max-w-7xl px-6 py-20">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-slate-500">Sección II</p>
        <h2 className="mt-2 text-4xl font-bold tracking-tight text-slate-900">Estado del bootstrapping</h2>
        <p className="mt-4 max-w-3xl text-lg leading-8 text-slate-600">
          El compilador de Silly Bot se compila a sí mismo por etapas. Cada generación debe producir, al recompilarse,
          un binario idéntico al de la generación siguiente. Esta propiedad se denomina punto fijo.
        </p>

        <ol className="mt-12 grid gap-px border border-slate-400 bg-slate-400 md:grid-cols-2 lg:grid-cols-3">
          {stages.map((s) => (
            <li key={s.id} className="flex flex-col bg-white p-6">
              <div className="flex items-start justify-between gap-4">
                <span className="font-mono text-5xl font-bold text-slate-300">{s.id}</span>
                <span
                  className={
                    "border px-2 py-1 font-mono text-[11px] uppercase tracking-wider " +
                    (s.status === "Completado"
                      ? "border-emerald-700 bg-emerald-50 text-emerald-800"
                      : "border-sky-700 bg-sky-50 text-sky-800")
                  }
                >
                  {s.status}
                </span>
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">Stage {s.id}: {s.name}</h3>
              <p className="mt-2 text-[15px] leading-7 text-slate-700">{s.summary}</p>
              <p className="mt-auto pt-4 font-mono text-xs text-slate-500">{s.compiler}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
