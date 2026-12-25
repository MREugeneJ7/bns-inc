import { useEffect, useMemo, useState } from "react";
import { classes, repoUrl, totalMethods, type ClassKind, type ClassReference as ClassDoc } from "../data/classes";
import CodeBlock from "./CodeBlock";
import Icon from "./Icon";

const kinds: (ClassKind | "Todas")[] = ["Todas", "Nativa", "Biblioteca", "Recurso"];
const anchorFor = (classId: string, method: string) => `metodo-${classId}-${method.replace(/[^a-zA-Z0-9]/g, "-")}`;
function hashClass() {
  const hash = decodeURIComponent(window.location.hash.slice(1));
  return classes.filter((c) => hash === `clase-${c.id}` || hash.startsWith(`metodo-${c.id}-`)).sort((a, b) => b.id.length - a.id.length)[0]?.id || "number";
}
function load(code: string, title: string) { window.dispatchEvent(new CustomEvent("silly:load", { detail: { code, title } })); }

function ClassDetail({ c, query }: { c: ClassDoc; query: string }) {
  const [expanded, setExpanded] = useState<string | null>(() => c.methods.find((m) => anchorFor(c.id, m.name) === decodeURIComponent(window.location.hash.slice(1)))?.name ?? c.methods[0]?.name ?? null);
  const q = query.toLowerCase().trim();
  const methods = q && !c.name.toLowerCase().includes(q) ? c.methods.filter((m) => `${m.name} ${m.signature} ${m.description}`.toLowerCase().includes(q)) : c.methods;
  useEffect(() => { if (q) setExpanded(methods[0]?.name ?? null); }, [q, c.id]);
  useEffect(() => {
    const sync = () => { const hash = decodeURIComponent(window.location.hash.slice(1)); const m = c.methods.find((m) => anchorFor(c.id, m.name) === hash); if (m) setExpanded(m.name); };
    window.addEventListener("hashchange", sync); return () => window.removeEventListener("hashchange", sync);
  }, [c]);
  return (
    <article id={`clase-${c.id}`} className="class-detail">
      <header className="class-detail-header"><div className="class-title-row"><span className="class-symbol">{c.name === "Silly bot" ? "SB" : c.name.slice(0, 1)}</span><div><p className="class-kind">{c.kind} · Stage {c.stage}+</p><h3>{c.name}</h3></div><span className="class-id">{c.classId ? `class_id ${c.classId}` : c.nativeOnly ? "Runtime nativo" : "Singleton"}</span></div><p>{c.description}</p></header>
      <div className="constructor"><span>Declaración</span><code>{c.constructor}</code></div>
      {c.fields.length > 0 && <div className="field-section"><h4>Campos</h4><div className="field-table"><div className="field-table-head"><span>Campo</span><span>Descripción</span></div>{c.fields.map(([name, desc]) => <div key={name}><code>{name}</code><span>{desc}</span></div>)}</div></div>}
      <div className="method-section"><div className="subsection-title"><h4>Métodos y operaciones</h4><span>{methods.length} documentados</span></div><div className="methods-list">{methods.map((m) => {
        const open = expanded === m.name;
        const anchor = anchorFor(c.id, m.name);
        return <div key={m.name} id={anchor} className={`method-item ${open ? "is-open" : ""}`}><button className="method-summary" onClick={() => { setExpanded(open ? null : m.name); history.replaceState(null, "", open ? `#clase-${c.id}` : `#${anchor}`); }} aria-expanded={open} aria-controls={`${anchor}-detail`}><span className="method-name">{m.name}</span><span className="method-desc">{m.description}</span><span className="method-stage">S{m.stage}</span><Icon name="chevron" size={16} className={open ? "rotated" : ""} /></button>
          {open && <div id={`${anchor}-detail`} className="method-body"><div className="signature"><span>Firma <a href={`#${anchor}`} className="method-permalink" aria-label={`Enlace permanente a ${m.name}`}>#</a></span><code>{m.signature}</code></div><dl className="method-contract"><div><dt>Parámetros</dt><dd>{m.params}</dd></div><div><dt>Retorno / efecto</dt><dd>{m.returns}</dd></div></dl>{m.quirk && <div className="method-quirk"><Icon name="info" size={17} /><p><strong>Quirk.</strong> {m.quirk}</p></div>}{m.example && <CodeBlock code={m.example} label="ejemplo.silly" />}{m.example && !c.nativeOnly && !m.nativeOnly ? <button className="try-method" onClick={() => load(m.example!, `${c.name}.${m.name}`)}><Icon name="play" size={14} />Probar este método<Icon name="arrow" size={15} /></button> : m.example ? <p className="native-note">Requiere capacidades del SO; en el Playground sólo se expone el subconjunto VFS de <code>File</code> sobre <code>/workspace</code> (véase la matriz de capacidades).</p> : null}</div>}
        </div>;
      })}</div></div>
      <div className="quirks"><h4><Icon name="alert" size={18} />Quirks y límites de {c.name}</h4><ul>{c.quirks.map((q) => <li key={q}>{q}</li>)}</ul></div>
      <div className="class-source"><Icon name="book" size={17} /><span>Fuente: <code>{c.source}</code></span><a href={repoUrl} target="_blank" rel="noreferrer">Ver repositorio<Icon name="external" size={14} /></a></div>
      {!c.nativeOnly && <button className="class-example" onClick={() => load(c.example, c.name)}><Icon name="play" size={16} />Probar un programa con {c.name}<Icon name="arrow" size={16} /></button>}
    </article>
  );
}

export default function ClassReference() {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<ClassKind | "Todas">("Todas");
  const [selected, setSelected] = useState(hashClass);
  useEffect(() => { const sync = () => { const id = hashClass(); if (id !== "number" || window.location.hash.startsWith("#clase-number") || window.location.hash.startsWith("#metodo-number-")) setSelected(id); }; window.addEventListener("hashchange", sync); return () => window.removeEventListener("hashchange", sync); }, []);
  const select = (id: string) => { setSelected(id); history.replaceState(null, "", `#clase-${id}`); };
  const filtered = useMemo(() => classes.filter((c) => (kind === "Todas" || c.kind === kind) && (!query.trim() || `${c.name} ${c.description} ${c.methods.map((m) => `${m.name} ${m.signature} ${m.description}`).join(" ")}`.toLowerCase().includes(query.toLowerCase().trim()))), [kind, query]);
  const current = filtered.find((c) => c.id === selected) || filtered[0];
  return <section id="referencia" className="section-shell reference-section"><div className="section-heading"><div><p className="eyebrow">Sección III · API del lenguaje</p><h2>Referencia de clases</h2><p>Un índice de clases y métodos, con contratos, ejemplos ejecutables y los quirks que no aparecen en la sintaxis.</p></div><div className="reference-stats"><span><strong>{classes.length}</strong> clases</span><span><strong>{totalMethods}</strong> operaciones</span><span><strong>0–6</strong> stages</span></div></div><div className="reference-toolbar"><label className="search-box"><Icon name="search" size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar clase o método: getsAdded, File…" aria-label="Buscar clase o método" />{query && <button onClick={() => setQuery("")} aria-label="Limpiar búsqueda"><Icon name="close" size={16} /></button>}</label><div className="filter-tabs" aria-label="Filtrar por tipo de clase">{kinds.map((k) => <button key={k} className={kind === k ? "active" : ""} aria-pressed={kind === k} onClick={() => setKind(k)}>{k === "Todas" ? "Todas" : k === "Nativa" ? "Nativas" : k === "Biblioteca" ? "Biblioteca" : "Recursos"}</button>)}</div></div>
    {filtered.length === 0 ? <div className="empty-reference"><Icon name="search" size={30} /><h3>No hay coincidencias</h3><p>Pruebe con un nombre de clase o método, por ejemplo number, getsAdded o File.</p><button onClick={() => { setQuery(""); setKind("Todas"); }}>Limpiar filtros</button></div> : <div className="reference-layout"><aside className="class-index"><div className="class-index-title"><Icon name="list" size={17} /><span>Índice de clases</span><span>{filtered.length}</span></div><label className="mobile-class-select"><span>Clase</span><select value={current?.id} onChange={(e) => select(e.target.value)} aria-label="Seleccionar clase">{filtered.map((c) => <option key={c.id} value={c.id}>{c.name} · Stage {c.stage}</option>)}</select></label><nav className="class-nav" aria-label="Clases">{filtered.map((c) => <button key={c.id} onClick={() => select(c.id)} className={current?.id === c.id ? "active" : ""}><span className={`class-dot ${c.kind.toLowerCase()}`} /><span>{c.name}</span><small>S{c.stage}</small></button>)}</nav><p className="index-note">Las clases marcadas como recurso requieren Linux x86_64 y el runtime nativo.</p></aside>{current && <ClassDetail key={current.id} c={current} query={query} />}</div>}
  </section>;
}
