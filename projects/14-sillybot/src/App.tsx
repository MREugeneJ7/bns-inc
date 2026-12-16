import { useEffect } from "react";
import Header from "./components/Header";
import Hero from "./components/Hero";
import Install from "./components/Install";
import Bootstrap from "./components/Bootstrap";
import ClassReference from "./components/ClassReference";
import Playground from "./components/Playground";
import SillyOSDemo from "./components/SillyOSDemo";
import WasmTargetPoc from "./components/WasmTargetPoc";
import Spec from "./components/Spec";

export default function App() {
  useEffect(() => {
    const scroll = () => {
      const hash = decodeURIComponent(window.location.hash.slice(1));
      if (!hash) return;
      setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: "instant", block: "start" }), 80);
    };
    scroll();
    window.addEventListener("hashchange", scroll);
    return () => window.removeEventListener("hashchange", scroll);
  }, []);
  return <div className="app-shell"><a href="#referencia" className="skip-link">Saltar a la referencia de clases</a><Header /><main><Hero /><Install /><Bootstrap /><ClassReference /><Playground /><SillyOSDemo /><WasmTargetPoc /><section id="especificacion" className="section-shell specification-section"><div className="section-heading"><div><p className="eyebrow">Sección VI · Documento normativo</p><h2>Especificación del lenguaje</h2><p>Los capítulos son normativos; los ejemplos son informativos salvo indicación expresa. Las convenciones de redacción se establecen en el capítulo 1.</p></div></div><Spec /></section></main><footer className="site-footer"><div><a href="#inicio" className="footer-brand">SILLY BOT<span>.</span></a><p>rad:z6TA5VYjHtofdcrtWTFWFya9fYeD</p></div><p>Documento elaborado a partir de los artefactos versionados en el repositorio. Los resultados de pruebas se limitan a los registros incluidos (Anexo C).</p><a href="#inicio">Volver al inicio ↑</a></footer></div>;
}
