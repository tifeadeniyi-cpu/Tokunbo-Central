/** Reads a PHP array literal such as array('n'=>'X','yt'=>array('a','b'),'feat'=>1). Enough for the artist list in the old music snippet. */
export function parsePhpArray(src: string): unknown {
  let i = 0;
  const ws = () => { while (i < src.length && /[\s,]/.test(src[i]!)) i++; };
  const value = (): unknown => {
    ws();
    if (src.startsWith("array(", i)) {
      i += 6;
      const list: unknown[] = [];
      const obj: Record<string, unknown> = {};
      let assoc = false;
      for (;;) {
        ws();
        if (i >= src.length) throw new Error("Unclosed array");
        if (src[i] === ")") { i++; break; }
        const v = value();
        ws();
        if (src.startsWith("=>", i)) { i += 2; assoc = true; obj[String(v)] = value(); }
        else list.push(v);
      }
      return assoc ? obj : list;
    }
    if (src[i] === "'") {
      let s = "";
      i++;
      while (i < src.length && src[i] !== "'") {
        if (src[i] === "\\" && (src[i + 1] === "'" || src[i + 1] === "\\")) { s += src[i + 1]; i += 2; } else s += src[i++];
      }
      i++;
      return s;
    }
    const m = /^-?\d+(\.\d+)?/.exec(src.slice(i));
    if (m) { i += m[0].length; return Number(m[0]); }
    const w = /^(true|false|null)/i.exec(src.slice(i));
    if (w) { i += w[0].length; return w[0].toLowerCase() === "null" ? null : w[0].toLowerCase() === "true"; }
    throw new Error(`Unexpected input at ${i}: ${src.slice(i, i + 20)}`);
  };
  return value();
}

/** Finds `$name=array(...)` in PHP code and returns the array literal text. */
export function extractPhpArray(code: string, name: string) {
  const start = code.indexOf(`$${name}=array(`);
  if (start < 0) return null;
  const open = code.indexOf("array(", start);
  let i = open + 6;
  let depth = 1;
  let inStr = false;
  for (; i < code.length && depth; i++) {
    const c = code[i];
    if (inStr) { if (c === "\\") i++; else if (c === "'") inStr = false; }
    else if (c === "'") inStr = true;
    else if (c === "(") depth++;
    else if (c === ")") depth--;
  }
  return code.slice(open, i);
}
