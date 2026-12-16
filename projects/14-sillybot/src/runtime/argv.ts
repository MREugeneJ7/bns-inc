// Splits a POSIX-style argument line (supporting single quotes, double quotes
// and backslash escapes) into distinct argv entries without invoking a shell.
export function parseArgv(raw: string): string[] {
  const args: string[] = [];
  let cur = "";
  let inToken = false;
  let quote: "'" | '"' | null = null;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote === "'") {
      if (ch === "'") quote = null;
      else cur += ch;
      continue;
    }
    if (quote === '"') {
      if (ch === '"') quote = null;
      else if (ch === "\\" && i + 1 < raw.length && (raw[i + 1] === '"' || raw[i + 1] === "\\")) {
        cur += raw[++i];
      } else {
        cur += ch;
      }
      continue;
    }
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      if (inToken) { args.push(cur); cur = ""; inToken = false; }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      inToken = true;
      continue;
    }
    if (ch === "\\" && i + 1 < raw.length) {
      cur += raw[++i];
      inToken = true;
      continue;
    }
    cur += ch;
    inToken = true;
  }
  if (inToken) args.push(cur);
  return args;
}
