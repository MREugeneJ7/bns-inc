import { RID } from "./Header";
import Icon from "./Icon";

const meta = [
  { k: "Identificador de repositorio", v: RID },
  { k: "Nombre del repositorio", v: "sillybot" },
  { k: "Revisión documentada", v: "Stage 6 · Sillyboot" },
  { k: "Objetivo de compilación", v: "ELF64 x86_64 Linux · sin libc" },
];

export default function Hero() {
  return (
    <section id="inicio" className="hero-section"><div className="hero-grid" aria-hidden="true" /><div className="hero-inner"><div className="hero-topline"><p className="eyebrow">Documento de referencia · SBLRM</p><span className="hero-revision"><span />Revisión 5.0</span></div><h1>SILLY BOT<span className="hero-period">.</span></h1><p className="hero-description">Manual de referencia del lenguaje orientado a objetos compilado directamente a código máquina ELF64. Sintaxis, semántica y contratos de implementación, sin intermediarios.</p><blockquote>«Nothing is a primitive. Everything is an object. C is a sin. Silly bot is watching.»</blockquote><dl className="hero-meta">{meta.map((m) => <div key={m.k}><dt>{m.k}</dt><dd>{m.v}</dd></div>)}</dl><div className="hero-actions"><a href="#referencia" className="button-primary"><Icon name="book" size={17} />Referencia de clases<Icon name="arrow" size={17} /></a><a href="#playground" className="button-secondary"><Icon name="play" size={16} />Pruébalo tú mismo</a><a href="#sillyos" className="button-secondary"><Icon name="cpu" size={16} />Arrancar SillyOS</a><a href="#especificacion" className="hero-text-link">Leer la especificación<Icon name="arrow" size={15} /></a></div></div></section>
  );
}
