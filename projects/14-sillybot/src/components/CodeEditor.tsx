import { useRef, type KeyboardEvent } from "react";

function highlight(code: string) {
  const pattern = /(#.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:Silly|bot|self|learns|class|taking|that|is|all|does|while|if|creates|calls|it|with|says|to|into|from|passive|for|true|false)\b|\b-?\d+\b)/gm;
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of code.matchAll(pattern)) {
    const i = match.index ?? 0;
    if (i > last) parts.push(code.slice(last, i));
    const token = match[0];
    const kind = token.startsWith("#") ? "comment" : token.startsWith('"') || token.startsWith("'") ? "string" : /^-?\d+$/.test(token) ? "number" : "keyword";
    parts.push(<span key={i} className={`token-${kind}`}>{token}</span>);
    last = i + token.length;
  }
  parts.push(code.slice(last));
  return parts;
}

export default function CodeEditor({ value, onChange, onRun, errorLine }: { value: string; onChange: (s: string) => void; onRun: () => void; errorLine?: number | null }) {
  const pre = useRef<HTMLPreElement>(null);
  const lines = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const sync = () => {
    if (area.current && pre.current) { pre.current.scrollTop = area.current.scrollTop; pre.current.scrollLeft = area.current.scrollLeft; }
    if (area.current && lines.current) lines.current.scrollTop = area.current.scrollTop;
  };
  const key = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); onRun(); }
    if (e.key === "Escape") { e.currentTarget.blur(); return; }
    if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      onChange(value.slice(0, start) + "    " + value.slice(end));
      requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = start + 4; });
    }
  };
  return (
    <div className="code-editor">
      <div className="line-numbers" ref={lines} aria-hidden="true">
        {value.split("\n").map((_, i) => <div key={i} className={errorLine === i + 1 ? "error-line" : ""}>{i + 1}</div>)}
      </div>
      <div className="editor-surface">
        <pre ref={pre} className="editor-highlight" aria-hidden="true">{highlight(value)}{"\n"}</pre>
        <textarea ref={area} value={value} onChange={(e) => onChange(e.target.value)} onScroll={sync} onKeyDown={key} spellCheck={false} autoCapitalize="off" autoCorrect="off" wrap="off" aria-label="Código Silly Bot" />
      </div>
    </div>
  );
}
