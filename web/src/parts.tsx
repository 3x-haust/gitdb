import { useState, type CSSProperties, type ReactNode } from "react";

import { usePrefs, type Lang } from "@axolotl/kit";

export function useLang(): Lang {
  return usePrefs((s) => s.lang);
}

export function useL() {
  const lang = useLang();
  return <T,>(ko: T, en: T) => (lang === "ko" ? ko : en);
}

export function Mark({ className = "mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="15" style={{ fill: "var(--ink, #151514)" }} />
      <path d="M20 18v28" stroke="#ff7a4d" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
      <circle cx="20" cy="18" r="5.5" fill="#ff7a4d" />
      <circle cx="20" cy="32" r="4.5" style={{ fill: "var(--ink, #151514)" }} stroke="#ff7a4d" strokeWidth="3" />
      <circle cx="20" cy="46" r="4.5" style={{ fill: "var(--ink, #151514)" }} stroke="#ff7a4d" strokeWidth="3" />
      <rect x="31" y="15" width="18" height="6" rx="3" style={{ fill: "var(--page, #efede6)" }} />
      <rect x="31" y="29" width="14" height="6" rx="3" style={{ fill: "var(--page, #efede6)" }} opacity="0.6" />
      <rect x="31" y="43" width="16" height="6" rx="3" style={{ fill: "var(--page, #efede6)" }} opacity="0.6" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <Mark />
      <span>GitDB</span>
    </span>
  );
}

const KEYWORDS = new Set([
  "import",
  "from",
  "const",
  "await",
  "new",
  "export",
  "true",
  "false",
  "null",
  "async",
  "return",
]);

type Tok = { t: string; c?: string };

function tokenize(src: string, lang: "ts" | "sh" | "json" | "sql"): Tok[] {
  const out: Tok[] = [];
  const re =
    lang === "sh"
      ? /(#[^\n]*)|("(?:[^"\\]|\\.)*")|(\b[A-Z_]+(?==))|(\bgitdb\b|\bnpm\b)/g
      : lang === "json"
        ? /("(?:[^"\\]|\\.)*")(\s*:)?|(\b\d+\b)/g
        : lang === "sql"
          ? /('(?:[^'\\]|\\.)*')|(\b(?:CREATE|TABLE|IF|NOT|EXISTS|INSERT|INTO|VALUES|DELETE|FROM|WHERE|SELECT|TRUE|FALSE)\b)/g
          : /(\/\/[^\n]*)|("(?:[^"\\]|\\.)*")|(\b[A-Za-z_$][\w$]*\b)(?=\s*\()|(\b[A-Za-z_$][\w$]*\b)/g;
  let last = 0;
  for (const m of src.matchAll(re)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ t: src.slice(last, i) });
    const s = m[0];
    if (lang === "sh") {
      out.push({ t: s, c: m[1] ? "cm" : m[2] ? "st" : m[3] ? "nm" : "fn" });
    } else if (lang === "json") {
      if (m[1] && m[2]) {
        out.push({ t: m[1], c: "fn" });
        out.push({ t: m[2] });
      } else out.push({ t: s, c: m[1] ? "st" : "nm" });
    } else if (lang === "sql") {
      out.push({ t: s, c: m[1] ? "st" : "kw" });
    } else if (m[1]) out.push({ t: s, c: "cm" });
    else if (m[2]) out.push({ t: s, c: "st" });
    else if (m[3]) out.push({ t: s, c: KEYWORDS.has(s) ? "kw" : "fn" });
    else out.push({ t: s, c: KEYWORDS.has(s) ? "kw" : undefined });
    last = i + s.length;
  }
  if (last < src.length) out.push({ t: src.slice(last) });
  return out;
}

function toLines(toks: Tok[]): { toks: Tok[]; indent: number }[] {
  const lines: Tok[][] = [[]];
  for (const tok of toks) {
    tok.t.split("\n").forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (part) lines[lines.length - 1].push({ t: part, c: tok.c });
    });
  }
  return lines.map((line) => ({ toks: line, indent: /^ */.exec(line.map((tok) => tok.t).join(""))?.[0].length ?? 0 }));
}

export function Code({ src, lang = "ts", className }: { src: string; lang?: "ts" | "sh" | "json" | "sql"; className?: string }) {
  return (
    <pre className={className ? `code ${className}` : "code"}>
      <code>
        {toLines(tokenize(src, lang)).map((line, n, all) => (
          <span key={n} className="cl" style={{ "--ind": line.indent } as CSSProperties}>
            {line.toks.map((tok, i) =>
              tok.c ? (
                <span key={i} className={`tk-${tok.c}`}>
                  {tok.t}
                </span>
              ) : (
                tok.t
              ),
            )}
            {n < all.length - 1 ? "\n" : ""}
          </span>
        ))}
      </code>
    </pre>
  );
}

export function CopyButton({ text, children, className }: { text: string; children?: ReactNode; className?: string }) {
  const L = useL();
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    } catch {
      setDone(false);
    }
  };
  return (
    <button type="button" className={className ?? "copy"} onClick={copy} aria-label={L("복사", "Copy")}>
      {children}
      <span className="copy-state" aria-live="polite">
        {done ? L("복사했어요", "Copied") : L("복사", "Copy")}
      </span>
    </button>
  );
}
