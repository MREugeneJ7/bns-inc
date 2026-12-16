import { useState } from "react";
import Icon from "./Icon";

export default function CodeBlock({ code, label = "silly", copyable = true }: { code: string; label?: string; copyable?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); }
    catch { const el = document.createElement("textarea"); el.value = code; document.body.append(el); el.select(); document.execCommand("copy"); el.remove(); setCopied(true); setTimeout(() => setCopied(false), 1500); }
  };
  return <div className="code-block"><div className="code-block-header"><span className="code-block-label">{label}</span>{copyable && <button className="code-copy" onClick={copy}><Icon name={copied ? "check" : "copy"} size={13} />{copied ? "Copiado" : "Copiar"}</button>}</div><pre tabIndex={0}><code>{code}</code></pre></div>;
}
