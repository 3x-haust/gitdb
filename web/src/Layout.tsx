import { useEffect, type ReactNode } from "react";
import styled, { createGlobalStyle, useTheme } from "styled-components";

import { fonts, Link, SiteFooter, useRoute, usePrefs } from "@axolotl/kit";

import { DOCS, GITHUB } from "./data";
import { gitdb, gitdbCss } from "./design";
import { Mark, useL, useLang, Wordmark } from "./parts";

function useInitialHash() {
  useEffect(() => {
    const hash = useRoute.getState().hash;
    if (hash.length > 1 && !history.state?.y)
      requestAnimationFrame(() => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView());
  }, []);
}

export function GitdbLayout({ children }: { children: ReactNode }) {
  const scheme = useTheme().scheme;
  const lang = useLang();
  const L = useL();
  const setLang = usePrefs((s) => s.setLang);
  const other = lang === "ko" ? "en" : "ko";
  useInitialHash();

  return (
    <Root data-scheme={scheme} data-lang={lang}>
      <PageStyle $scheme={scheme} $lang={lang} />
      <a className="skip" href="#main">
        {L("본문 바로가기", "Skip to content")}
      </a>
      <header className="top">
        <div className="top-in">
          <Link className="brand" href="/gitdb" aria-label="GitDB">
            <Mark />
            <span className="brand-name">gitdb</span>
            <span className="prompt" aria-hidden="true">
              <span className="dim">$</span> git log --graph -p
            </span>
          </Link>
          <nav className="nav" aria-label={L("사이트", "Site")}>
            <a className="nav-x" href="#how">
              {L("저장되는 방식", "How it saves")}
            </a>
            <a className="nav-x" href="#speed">
              {L("속도", "Speed")}
            </a>
            <a className="nav-x" href={DOCS}>
              {L("문서", "Docs")}
            </a>
            <button type="button" className="nav-x" lang={other} onClick={() => setLang(other)}>
              {lang === "ko" ? "EN" : "한국어"}
            </button>
            <a className="nav-gh" href={GITHUB}>
              GitHub
            </a>
          </nav>
        </div>
      </header>
      <main id="main">{children}</main>
      <SiteFooter
        lang={lang}
        width={1180}
        brand={
          <Link className="foot-brand" href="/gitdb" aria-label="GitDB">
            <Wordmark />
          </Link>
        }
        line={L("앱 데이터를 GitHub 저장소에 커밋으로 저장해요.", "Keeps your app's data in a GitHub repo, one commit per save.")}
        nav={
          <>
            <a href={GITHUB}>{L("소스 코드", "Source code")}</a>
            <a href={`${DOCS}/API.md`}>API</a>
            <a href={`${DOCS}/ARCHITECTURE.md`}>{L("설계", "Architecture")}</a>
            <a href={`${DOCS}/BENCHMARKS.md`}>{L("벤치마크", "Benchmarks")}</a>
            <button type="button" lang={other} onClick={() => setLang(other)}>
              {lang === "ko" ? "English" : "한국어"}
            </button>
          </>
        }
        aside={<Link href="/">{L("아홀로틀이 만들어요", "Made by Axolotl")}</Link>}
      />
    </Root>
  );
}

const PageStyle = createGlobalStyle<{ $scheme: "light" | "dark"; $lang: "ko" | "en" }>`
  html, body { overflow-x: clip; }
  html body {
    background: ${(p) => gitdb[p.$scheme].page};
    color: ${(p) => gitdb[p.$scheme].ink};
    font: 15px/1.6 ${fonts.mono};
    word-break: ${(p) => (p.$lang === "ko" ? "keep-all" : "normal")};
    overflow-wrap: ${(p) => (p.$lang === "ko" ? "anywhere" : "normal")};
  }
`;

const Root = styled.div`
  ${gitdbCss}

  color: var(--ink);
  font: 15px/1.6 var(--mono);
  -webkit-font-smoothing: antialiased;

  h1, h2, h3 { margin: 0; font-weight: 700; text-wrap: balance; }
  p { margin: 0; text-wrap: pretty; }
  a { color: inherit; }
  ul, ol { margin: 0; padding: 0; list-style: none; }
  pre, code { font-family: var(--mono); }
  button { font: inherit; color: inherit; }
  a:focus-visible, button:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
  .dim { color: var(--ink-3); }
  .soft { color: var(--ink-2); }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .skip { position: absolute; left: -999px; top: 8px; z-index: 30; padding: 6px 10px; background: var(--ink); color: var(--page); }
  .skip:focus { left: 8px; }

  .wordmark { display: inline-flex; align-items: center; gap: 10px; font: 700 18px/1 var(--mono); }
  .wordmark .mark { width: 26px; height: 26px; display: block; }

  .top { position: sticky; top: 0; z-index: 20; background: color-mix(in srgb, var(--page) 90%, transparent); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border-bottom: 1px solid var(--line); }
  .top-in { display: flex; align-items: center; justify-content: space-between; gap: 16px; max-width: 1180px; height: 52px; margin: 0 auto; padding: 0 28px; }
  .brand { display: inline-flex; align-items: center; gap: 10px; min-width: 0; text-decoration: none; font-size: 14px; }
  .brand .mark { width: 22px; height: 22px; flex: none; display: block; }
  .brand-name { font-weight: 700; }
  .prompt { color: var(--ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .nav { display: flex; align-items: center; gap: 4px; font-size: 13.5px; }
  .nav-x { padding: 4px 8px; border: 0; background: none; color: var(--ink-2); text-decoration: none; cursor: pointer; }
  .nav-x:hover { color: var(--ink); background: var(--sel); }
  .nav-gh { margin-left: 6px; padding: 4px 10px; color: var(--page); background: var(--ink); text-decoration: none; font-weight: 700; }

  main { max-width: 1180px; margin: 0 auto; padding: 40px 28px 0; }

  .commit { display: grid; grid-template-columns: 44px minmax(0, 1fr); scroll-margin-top: 64px; }
  .graph { position: relative; }
  .graph::before { content: ""; position: absolute; left: 11px; top: 0; bottom: 0; width: 1px; background: color-mix(in srgb, var(--graph) 45%, transparent); }
  .commit:first-child .graph::before { top: 10px; }
  .commit.root .graph::before { bottom: auto; height: 10px; }
  .node { position: absolute; left: 6px; top: 5px; width: 11px; height: 11px; border-radius: 50%; background: var(--page); box-shadow: inset 0 0 0 2px var(--graph); }
  .commit.on .node { background: var(--graph); }
  .c-body { padding-bottom: clamp(112px, 13vw, 180px); min-width: 0; }
  .c-meta { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; font-size: 12.5px; line-height: 20px; color: var(--ink-3); }
  .c-hash { color: var(--graph); font-weight: 700; }
  .c-head { color: var(--graph); }
  .c-head b { color: var(--add); font-weight: 700; }
  .c-who { font-size: 12.5px; line-height: 20px; color: var(--ink-3); }
  .c-msg { margin: 18px 0 0; max-width: 22em; color: var(--ink); font-size: clamp(28px, 3.5vw, 46px); line-height: 1.18; letter-spacing: -0.035em; }
  .c-msg.big { margin-top: 26px; max-width: none; font-size: clamp(40px, 6.6vw, 92px); line-height: 1.06; letter-spacing: -0.05em; }
  &[data-lang="ko"] .c-msg { line-height: 1.32; letter-spacing: -0.04em; word-spacing: -0.22em; }
  &[data-lang="ko"] .note, &[data-lang="ko"] .d-lines { word-spacing: -0.12em; }
  &[data-lang="ko"] .c-msg.big { line-height: 1.18; letter-spacing: -0.06em; }
  .c-msg .ln { display: block; }
  .c-text { margin-top: 20px; max-width: 36em; display: grid; gap: 6px; color: var(--ink-2); font: 18px/1.65 var(--sans); letter-spacing: -0.005em; }
  .lede { margin-top: 28px; max-width: 30em; color: var(--ink-2); font: 21px/1.6 var(--sans); letter-spacing: -0.01em; }
  .lede code { color: var(--ink); font-size: 0.92em; }
  .c-text strong { color: var(--ink); font-weight: 400; }

  .install { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px 18px; margin-top: 32px; padding: 12px 14px 12px 18px; border: 1px solid var(--line-2); font-size: 17px; }
  .install code { color: var(--ink); }
  .install .dollar { color: var(--ink-3); margin-right: 10px; }
  .copy { padding: 2px 8px; border: 1px solid var(--line-2); background: none; color: var(--ink-2); font-size: 13px; cursor: pointer; }
  .copy:hover { color: var(--ink); border-color: var(--ink-2); }
  .links { display: flex; flex-wrap: wrap; gap: 4px 22px; margin-top: 16px; font-size: 13.5px; color: var(--ink-2); }
  .links a { text-decoration: none; }
  .links a::before { content: "→ "; color: var(--ink-3); }
  .links a:hover { text-decoration: underline; text-underline-offset: 4px; }

  .diff { margin-top: 36px; padding: 16px 20px 18px; border: 1px solid var(--line); background: var(--sel); font-size: 12.5px; line-height: 1.7; min-width: 0; }
  .hero-log { margin-top: 64px; }
  .hero-log .diff { margin-top: 0; }
  .diff + .diff { margin-top: 16px; }
  .d-file { font-weight: 700; color: var(--ink); overflow-wrap: anywhere; }
  .d-sub { color: var(--ink-3); }
  .d-lines { margin: 6px 0 0; padding: 0; overflow-x: auto; white-space: pre; }
  .d-lines.wrap { white-space: pre-wrap; word-break: break-all; }
  .d-lines > span { display: block; }
  .l-add { color: var(--add); }
  .l-del { color: var(--del); }
  .l-hunk { color: var(--hunk); }
  .l-ctx { color: var(--ink-2); }

  .tabs { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; margin-top: 34px; font-size: 13.5px; }
  .tab { padding: 3px 9px; border: 1px solid transparent; background: none; color: var(--ink-2); cursor: pointer; }
  .tab:hover { color: var(--ink); }
  .tab.on { border-color: var(--line-2); color: var(--ink); background: var(--sel); }
  .tabs .copy { margin-left: auto; }
  .tabs + .diff { margin-top: 14px; }
  .fit .diff { margin-top: 0; }

  .list { margin-top: 22px; display: grid; gap: 6px; font: 17px/1.6 var(--sans); }
  .list li { color: var(--ink-2); }
  .list li::before { content: "– "; color: var(--ink-3); }
  .steps { margin-top: 26px; display: grid; gap: 0; font-size: 14.5px; border-top: 1px solid var(--line); max-width: 760px; font: 16px/1.55 var(--sans); }
  .steps li { display: grid; grid-template-columns: 34px 190px minmax(0, 1fr); gap: 12px; padding: 9px 0; border-bottom: 1px solid var(--line); }
  .steps .n { color: var(--ink-3); }
  .steps code { color: var(--ink); font-size: 14px; }
  .steps .n { font-family: var(--mono); font-size: 13px; padding-top: 2px; }
  .steps span:last-child { color: var(--ink-2); }
  .note { margin-top: 16px; color: var(--ink-3); font-size: 13px; }
  .note::before { content: "# "; }

  .flow { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 14px; margin-top: 28px; font-size: 15px; }
  .flow .arrow { color: var(--ink-3); }
  .flow b { font-weight: 700; }
  .flow span.soft { font-size: 13.5px; }

  .split { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px; }
  .split > div { min-width: 0; }

  .tree { margin-top: 28px; padding: 16px 20px; border: 1px solid var(--line); background: var(--sel); font-size: 13px; line-height: 1.9; white-space: pre; overflow-x: auto; }
  .tree .ok { color: var(--add); }
  .tree .skip-row { color: var(--ink-3); }
  .tree .skip-row .f { text-decoration: line-through; }

  .bench { margin-top: 30px; max-width: 900px; font-size: 13.5px; }
  .bench-top { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 22px; }
  .legend { display: flex; flex-wrap: wrap; gap: 4px 18px; color: var(--ink-2); }
  .legend i { display: inline-block; width: 18px; height: 10px; margin-right: 8px; vertical-align: 0; }
  .sw-local, .bar-local { background: var(--ink); }
  .sw-gh, .bar-gh { background: repeating-linear-gradient(90deg, var(--ink-2) 0 2px, transparent 2px 4px); }
  .bars { display: grid; gap: 18px; margin-top: 22px; }
  .bar-row { display: grid; grid-template-columns: 170px minmax(0, 1fr); gap: 16px; align-items: center; }
  .bar-name { color: var(--ink); }
  .bar-pair { display: grid; gap: 5px; }
  .bar-line { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .bar { display: block; height: 12px; flex: none; }
  .bar-val { color: var(--ink-2); white-space: nowrap; }
  .bench-foot { margin-top: 22px; color: var(--ink-3); }
  .bench-foot a { color: var(--ink-2); }

  .fit { margin-top: 30px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 30px; }

  @media (max-width: 960px) {
    .top-in, main { padding-left: 20px; padding-right: 20px; }
    .prompt, .nav .nav-x[href^="#"] { display: none; }
    .split, .fit { grid-template-columns: minmax(0, 1fr); gap: 0; }
    .steps li { grid-template-columns: 28px minmax(0, 1fr); }
    .steps li span:last-child { grid-column: 2; }
  }
  @media (max-width: 640px) {
    .top-in, main { padding-left: 14px; padding-right: 14px; }
    main { padding-top: 28px; }
    .commit { grid-template-columns: 28px minmax(0, 1fr); }
    .graph::before { left: 7px; }
    .commit:first-child .graph::before { top: 10px; }
    .node { left: 2px; width: 11px; height: 11px; top: 5px; }
    .c-meta, .c-who { font-size: 11.5px; }
    .c-text, .list { font-size: 16px; }
    .lede { font-size: 18px; }
    .install { display: flex; padding: 10px 12px; }
    .diff { padding: 12px 12px 14px; }
    .hero-log { margin-top: 48px; }
    .diff, .tree { font-size: 11.5px; }
    .d-lines { white-space: pre-wrap; word-break: break-word; }
    .install code { font-size: 14px; }
    .bar-row { grid-template-columns: minmax(0, 1fr); gap: 6px; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; }
  }
`;
