import { useEffect, useState } from "react";
import Icon from "./Icon";

export const RID = "rad:z6TA5VYjHtofdcrtWTFWFya9fYeD";
const links = [
  { href: "#instalar", label: "Instalación" },
  { href: "#bootstrap", label: "Bootstrap" },
  { href: "#referencia", label: "Clases" },
  { href: "#playground", label: "Pruébalo" },
  { href: "#sillyos", label: "SillyOS" },
  { href: "#wasm-poc", label: "Wasm" },
  { href: "#especificacion", label: "Especificación" },
];

export default function Header() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <header className="site-header">
      <div className="header-inner"><a href="#inicio" className="brand" onClick={() => setOpen(false)}><span className="brand-mark">SB</span><span>SILLY BOT<span className="brand-sub">LANGUAGE REFERENCE</span></span></a>
        <nav className="desktop-nav" aria-label="Navegación principal">{links.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}</nav>
        <a href={`https://radicle.network/nodes/iris.radicle.network/${RID}`} target="_blank" rel="noreferrer" className="repo-link"><span className="repo-dot" />Radicle<Icon name="external" size={13} /></a>
        <button className="menu-toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? "Cerrar menú" : "Abrir menú"}><Icon name={open ? "close" : "menu"} size={23} /></button>
      </div>
      {open && <nav id="mobile-nav" className="mobile-nav" aria-label="Navegación móvil">{links.map((l) => <a key={l.href} href={l.href} onClick={() => setOpen(false)}>{l.label}<Icon name="arrow" size={16} /></a>)}<a href={`https://radicle.network/nodes/iris.radicle.network/${RID}`} target="_blank" rel="noreferrer">Repositorio Radicle<Icon name="external" size={16} /></a></nav>}
    </header>
  );
}
