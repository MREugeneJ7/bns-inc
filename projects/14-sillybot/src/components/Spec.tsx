import { useState } from "react";
import { chapters, type Block, type Chapter, type Section } from "../data/spec";
import CodeBlock from "./CodeBlock";
import Icon from "./Icon";

function Inline({ text }: { text: string }) {
  return <>{text.split("`").map((part, i) => i % 2 === 1 ? <code key={i} className="inline-code">{part}</code> : <span key={i}>{part}</span>)}</>;
}
function BlockView({ block }: { block: Block }) {
  switch (block.t) {
    case "p": return <p className="spec-paragraph"><Inline text={block.text} /></p>;
    case "label": return <h4 className="spec-label">{block.text}</h4>;
    case "rules": return <ul className="spec-rules">{block.items.map((item, i) => <li key={i}><span aria-hidden="true" /><span><Inline text={item} /></span></li>)}</ul>;
    case "code": return <CodeBlock code={block.code} label={block.label ?? "silly"} />;
    case "table": return <div className="spec-table-wrap" tabIndex={0} role="region" aria-label="Tabla de especificación; desplazar horizontalmente"><table className="spec-table"><thead><tr>{block.head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{block.rows.map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c}><Inline text={cell} /></td>)}</tr>)}</tbody></table></div>;
  }
}
function SectionView({ section }: { section: Section }) { return <section id={section.id} className="spec-subsection"><h3><span>{section.num}</span>{section.title}</h3>{section.blocks.map((b, i) => <BlockView key={i} block={b} />)}</section>; }
function ChapterView({ chapter }: { chapter: Chapter }) { return <article id={chapter.id} className="spec-chapter"><header><p className="eyebrow">{chapter.id.startsWith("anexo") ? "Anexo" : "Capítulo"} {chapter.num}</p><h2>{chapter.title}</h2><p>{chapter.intro}</p></header>{chapter.sections.map((s) => <SectionView key={s.id} section={s} />)}</article>; }

export default function Spec() {
  const [open, setOpen] = useState(false);
  return <div className="spec-layout"><aside className="spec-aside"><button className="toc-toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="spec-toc"><Icon name="list" size={18} />Índice del manual<Icon name="chevron" size={16} className={open ? "rotated" : ""} /></button><nav id="spec-toc" className={`spec-toc ${open ? "open" : ""}`} aria-label="Índice del manual"><p className="eyebrow">Índice</p><ul>{chapters.map((c) => <li key={c.id}><a href={`#${c.id}`} onClick={() => setOpen(false)}><span>{c.num}</span>{c.title}</a></li>)}</ul></nav></aside><div className="spec-content">{chapters.map((c) => <ChapterView key={c.id} chapter={c} />)}</div></div>;
}
