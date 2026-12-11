import { useEffect, type ReactNode } from "react";
import styled, { createGlobalStyle, useTheme } from "styled-components";

import { fonts, Link, SiteFooter, useRoute, usePrefs } from "@axolotl/kit";

import { DOCS, GITHUB } from "./data";
import { gitdb, gitdbCss } from "./design";
import { useL, useLang, Wordmark } from "./parts";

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
            <Wordmark />
          </Link>
          <nav className="nav" aria-label={L("사이트", "Site")}>
            <a className="nav-x" href="#how">
              {L("동작 방식", "How it works")}
            </a>
            <a className="nav-x" href="#speed">
              {L("벤치마크", "Benchmarks")}
            </a>
            <a className="nav-x" href={DOCS}>
              {L("문서", "Docs")}
            </a>
            <button type="button" className="lang" lang={other} onClick={() => setLang(other)}>
              {lang === "ko" ? "EN" : "한국어"}
            </button>
            <a className="btn btn-ink btn-sm" href={GITHUB}>
              GitHub
            </a>
          </nav>
        </div>
      </header>
      <main id="main">{children}</main>
      <SiteFooter
        lang={lang}
        width={1136}
        brand={
          <Link className="foot-brand" href="/gitdb" aria-label="GitDB">
            <Wordmark />
          </Link>
        }
        line={L("GitHub 저장소를 데이터베이스로 쓰는 서버리스 RDB예요.", "A serverless, RDB-like database stored in a GitHub repository.")}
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
    font: 16px/1.55 ${fonts.text};
    word-break: ${(p) => (p.$lang === "ko" ? "keep-all" : "normal")};
    overflow-wrap: ${(p) => (p.$lang === "ko" ? "anywhere" : "normal")};
  }
`;

const Root = styled.div`
  ${gitdbCss}

  color: var(--ink);
  font: 16px/1.55 var(--font);
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;

  h1, h2, h3 { margin: 0; font-weight: 650; text-wrap: balance; }
  p { margin: 0; text-wrap: pretty; }
  a { color: inherit; }
  ul, ol { margin: 0; padding: 0; list-style: none; }
  code, pre { font-family: var(--mono); }
  button { font: inherit; color: inherit; }
  a:focus-visible, button:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 8px; }
  .mono { font-family: var(--mono); }
  .muted { color: var(--ink-3); }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

  .skip { position: absolute; left: -999px; top: 8px; z-index: 30; padding: 8px 12px; border-radius: 8px; background: var(--ink); color: var(--page); }
  .skip:focus { left: 8px; }

  .wordmark { display: inline-flex; align-items: center; gap: 10px; font: 650 19px/1 var(--display); letter-spacing: -0.02em; }
  .wordmark .mark { width: 28px; height: 28px; display: block; border-radius: 7px; }
  &[data-scheme="dark"] .wordmark .mark { box-shadow: 0 0 0 1px var(--line-2); }

  .top { position: sticky; top: 0; z-index: 20; background: color-mix(in srgb, var(--page) 82%, transparent); backdrop-filter: saturate(1.4) blur(14px); -webkit-backdrop-filter: saturate(1.4) blur(14px); box-shadow: 0 1px 0 var(--line); }
  .top-in { display: flex; align-items: center; justify-content: space-between; max-width: 1200px; height: 62px; margin: 0 auto; padding: 0 32px; }
  .brand { color: var(--ink); text-decoration: none; }
  .nav { display: flex; align-items: center; gap: 2px; }
  .nav-x, .nav .lang { padding: 6px 11px; border: 0; border-radius: 9px; background: none; font-size: 14.5px; color: var(--ink-2); text-decoration: none; cursor: pointer; }
  .nav-x:hover, .nav .lang:hover { color: var(--ink); background: var(--btn); }
  .nav .btn { margin-left: 8px; }

  .btn { display: inline-flex; align-items: center; justify-content: center; height: 44px; padding: 0 20px; border-radius: 12px; background: var(--btn); color: var(--ink); font-size: 15px; font-weight: 600; text-decoration: none; white-space: nowrap; transition: background 0.15s; }
  .btn:hover { background: var(--btn-hover); }
  .btn-ink { background: var(--ink); color: var(--page); }
  .btn-ink:hover { background: color-mix(in srgb, var(--ink) 86%, var(--page)); }
  .btn-sm { height: 34px; padding: 0 14px; border-radius: 10px; font-size: 14px; }
  .cta-row { display: flex; flex-wrap: wrap; gap: 8px; }

  .install { display: flex; align-items: center; gap: 12px; height: 52px; padding: 0 8px 0 18px; border-radius: 14px; background: var(--code); color: var(--code-ink); font: 14.5px var(--mono); max-width: 460px; text-align: left; }
  .install .prompt { color: var(--tok-key); }
  .install code { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .copy { display: inline-flex; align-items: center; height: 36px; padding: 0 12px; border: 0; border-radius: 9px; background: rgb(255 255 255 / 0.08); color: var(--code-ink); font: 600 13px var(--font); cursor: pointer; transition: background 0.15s; }
  .copy:hover { background: rgb(255 255 255 / 0.15); }
  .install-big { height: 60px; font-size: 16px; max-width: 520px; margin: 0 auto; }

  main { overflow: hidden; }

  .hero { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 64px; align-items: center; max-width: 1200px; margin: 0 auto; padding: 88px 32px 24px; }
  .hero::before { content: ""; position: absolute; inset: -40px -50vw 0; z-index: -1; background-image: linear-gradient(var(--grid) 1px, transparent 1px), linear-gradient(90deg, var(--grid) 1px, transparent 1px); background-size: 32px 32px; mask-image: radial-gradient(70% 80% at 60% 40%, #000 30%, transparent 75%); -webkit-mask-image: radial-gradient(70% 80% at 60% 40%, #000 30%, transparent 75%); }
  .tag { display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px 6px 10px; border-radius: 999px; background: var(--surface); box-shadow: 0 0 0 1px var(--line); font: 13px var(--mono); color: var(--ink-2); }
  .tag .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); }
  .hero h1 { margin-top: 24px; font-family: var(--display); font-size: clamp(42px, 5.6vw, 76px); line-height: 1.02; letter-spacing: -0.045em; font-weight: 700; }
  &[data-lang="ko"] .hero h1 { line-height: 1.16; letter-spacing: -0.035em; font-size: clamp(38px, 4.4vw, 60px); }
  .hero h1 .ln { display: block; white-space: nowrap; }
  .lede { margin-top: 22px; max-width: 470px; font-size: 18.5px; line-height: 1.6; color: var(--ink-2); }
  .hero-cta { display: grid; gap: 14px; margin-top: 34px; }

  .repo { margin: 0; border-radius: 20px; background: var(--surface); box-shadow: 0 0 0 1px var(--line), 0 30px 60px -30px rgb(20 18 10 / 0.25); overflow: hidden; }
  &[data-scheme="dark"] .repo { box-shadow: 0 0 0 1px var(--line), 0 30px 60px -30px rgb(0 0 0 / 0.7); }
  .repo-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 18px; border-bottom: 1px solid var(--line); font: 13px var(--mono); }
  .repo-name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .repo-branch { flex: none; padding: 3px 9px; border-radius: 999px; background: var(--accent-soft); color: var(--accent); font-size: 12px; }
  .repo-path { display: flex; justify-content: space-between; padding: 10px 18px; background: var(--panel); font: 12.5px var(--mono); color: var(--ink-2); }
  .repo-rows { padding: 8px 0 6px; }
  .row { position: relative; display: grid; grid-template-columns: 40px minmax(0, 1fr); padding: 0 18px 0 8px; }
  .row-first .row-body { padding-top: 10px; }
  .rail { position: relative; display: flex; justify-content: center; }
  .rail::before { content: ""; position: absolute; top: 0; bottom: 0; left: 50%; width: 2px; margin-left: -1px; background: var(--line-2); }
  .row:first-child .rail::before { top: 14px; }
  .row:last-child .rail::before { bottom: calc(100% - 14px); }
  .node { position: relative; z-index: 1; width: 11px; height: 11px; margin-top: 9px; border-radius: 50%; background: var(--surface); box-shadow: inset 0 0 0 2px var(--ink-3); }
  .row-first .node { margin-top: 34px; }
  .node-head { background: var(--accent); box-shadow: 0 0 0 4px var(--accent-soft); }
  .row-body { display: grid; gap: 2px; min-width: 0; padding: 4px 0 6px; }
  .row-call { margin-bottom: 4px; font: 600 12.5px var(--mono); color: var(--ink); }
  .row-file { font: 11.5px var(--mono); color: var(--ink-3); }
  .row .row-sql { margin: 0; padding: 0; background: none; font-size: 12.5px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; color: var(--ink-2); }
  .row .row-sql .tk-kw { color: var(--accent); }
  .row .row-sql .tk-st { color: var(--ok); }
  .repo-foot { display: flex; justify-content: space-between; padding: 12px 18px; border-top: 1px solid var(--line); font-size: 12.5px; color: var(--ink-2); }
  .seq { font: 600 12.5px var(--mono); color: var(--accent); }

  .block { max-width: 1200px; margin: 0 auto; padding: clamp(80px, 10vw, 132px) 32px 0; }
  .head { max-width: 640px; }
  .kicker { margin-bottom: 14px; font-size: 14px; font-weight: 600; color: var(--accent); }
  .block h2 { font-family: var(--display); font-size: clamp(32px, 3.8vw, 50px); line-height: 1.08; letter-spacing: -0.04em; }
  &[data-lang="ko"] .block h2 { line-height: 1.24; letter-spacing: -0.03em; }
  .sub { margin-top: 18px; font-size: 17.5px; line-height: 1.65; color: var(--ink-2); }

  .lanes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 48px; }
  .lane { position: relative; padding: 26px 26px 24px; border-radius: 20px; background: var(--surface); box-shadow: 0 0 0 1px var(--line); }
  .lane + .lane::before { content: ""; position: absolute; top: 50%; left: -12px; width: 12px; height: 2px; background: var(--line-2); }
  .lane-n { font: 600 12px var(--mono); color: var(--ink-3); }
  .lane h3 { margin-top: 18px; font-size: 22px; letter-spacing: -0.02em; }
  .lane p { margin-top: 6px; color: var(--ink-2); font-size: 15px; }
  .lane code { display: inline-block; margin-top: 18px; padding: 5px 10px; border-radius: 8px; background: var(--panel); font-size: 12.5px; color: var(--ink); }

  .commit-steps { margin-top: 12px; padding: 30px 32px; border-radius: 20px; background: var(--code); color: var(--code-ink); }
  &[data-scheme="dark"] .commit-steps, &[data-scheme="dark"] .editor, &[data-scheme="dark"] .install { box-shadow: inset 0 0 0 1px var(--line); }
  .steps-title { font-size: 14px; font-weight: 600; color: var(--code-dim); }
  .commit-steps ol { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; margin-top: 18px; counter-reset: s; }
  .commit-steps li { position: relative; display: grid; gap: 8px; align-content: start; padding: 16px 16px 18px; border-radius: 14px; background: rgb(255 255 255 / 0.04); box-shadow: inset 0 0 0 1px var(--code-line); }
  .commit-steps li code { font-size: 13.5px; color: var(--tok-key); }
  .commit-steps li:last-child code { color: var(--tok-str); }
  .commit-steps li span { font-size: 14px; line-height: 1.5; color: var(--code-ink); opacity: 0.8; }
  .steps-note { margin-top: 18px; font-size: 14.5px; color: var(--code-dim); }

  .start-grid { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); gap: 56px; align-items: start; }
  .checks { display: grid; gap: 10px; margin-top: 28px; }
  .checks li { position: relative; padding-left: 26px; font-size: 15.5px; }
  .checks li::before { content: ""; position: absolute; left: 2px; top: 6px; width: 12px; height: 7px; border-left: 2px solid var(--ok); border-bottom: 2px solid var(--ok); transform: rotate(-45deg); }
  .warn { margin-top: 26px; padding: 14px 16px; border-radius: 14px; background: var(--panel); font-size: 14.5px; color: var(--ink-2); }

  .editor { border-radius: 20px; background: var(--code); overflow: hidden; box-shadow: 0 30px 60px -34px rgb(0 0 0 / 0.45); }
  .tabs { display: flex; align-items: center; gap: 4px; padding: 10px 10px 0; border-bottom: 1px solid var(--code-line); }
  .tab { height: 38px; padding: 0 14px; border: 0; border-radius: 10px 10px 0 0; background: none; color: var(--code-dim); font-size: 14px; font-weight: 600; cursor: pointer; }
  .tab.on { color: var(--code-ink); box-shadow: inset 0 -2px 0 var(--tok-key); }
  .copy-tab { margin-left: auto; margin-bottom: 6px; }

  .code { margin: 0; padding: 22px 24px; overflow-x: auto; background: var(--code); color: var(--code-ink); font-size: 13.5px; line-height: 1.7; tab-size: 2; }
  .tk-kw { color: var(--tok-key); }
  .tk-st { color: var(--tok-str); }
  .tk-fn { color: var(--tok-fn); }
  .tk-nm { color: var(--tok-num); }
  .tk-cm { color: var(--code-dim); }

  .files { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 48px; }
  .filecard { display: flex; flex-direction: column; padding: 24px; border-radius: 22px; background: var(--surface); box-shadow: 0 0 0 1px var(--line); min-width: 0; }
  .filecard header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .filecard h3 { font-size: 21px; letter-spacing: -0.02em; }
  .pill { padding: 4px 10px; border-radius: 999px; background: var(--panel); font: 12px var(--mono); color: var(--ink-2); }
  .tree { margin-top: 18px; padding: 14px 16px; border-radius: 14px; background: var(--panel); font: 13px/1.75 var(--mono); color: var(--ink-2); }
  .tree .t1 { padding-left: 18px; }
  .tree .t2 { padding-left: 36px; }
  .tree .hl { color: var(--ink); font-weight: 600; }
  .file-label { margin: 18px 0 8px; font: 12.5px var(--mono); color: var(--ink-3); }
  .filecard .code { border-radius: 14px; padding: 16px 18px; font-size: 12.5px; white-space: pre-wrap; word-break: break-word; }
  .cipher { color: var(--code-dim); letter-spacing: 0.02em; word-break: break-all; }
  .file-note { margin-top: auto; padding-top: 18px; font-size: 14.5px; color: var(--ink-2); }

  .split { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 56px; align-items: center; }
  .open-steps { display: grid; gap: 10px; margin-top: 28px; }
  .open-steps li { display: flex; align-items: baseline; gap: 12px; font-size: 15.5px; }
  .open-steps .n { flex: none; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: var(--panel); font: 600 12px var(--mono); color: var(--ink-2); transform: translateY(-1px); }
  .segments { padding: 26px; border-radius: 22px; background: var(--surface); box-shadow: 0 0 0 1px var(--line); }
  .seg-manifest { display: flex; justify-content: space-between; align-items: center; padding: 14px 16px; border-radius: 14px; background: var(--code); color: var(--code-ink); font-size: 14px; }
  .seg-manifest .seq { color: var(--tok-key); }
  .segments ul { display: grid; gap: 8px; margin: 10px 0 0 18px; padding-left: 14px; border-left: 2px solid var(--line-2); }
  .seg { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 14px; border-radius: 12px; font-size: 13px; }
  .seg .mono { overflow: hidden; text-overflow: ellipsis; }
  .seg-x { position: absolute; left: -22px; top: -8px; width: 14px; height: calc(50% + 8px); border-left: 2px solid var(--line-2); border-bottom: 2px solid var(--line-2); border-bottom-left-radius: 8px; }
  .seg.on { background: var(--panel); }
  .seg.on .state { color: var(--ok); }
  .seg.off { box-shadow: inset 0 0 0 1.5px var(--line-2); background-image: repeating-linear-gradient(135deg, transparent 0 7px, var(--grid) 7px 8px); color: var(--ink-3); }
  .seg-y { border-style: dashed; border-left-color: transparent; }
  .seg.off .mono { text-decoration: line-through; text-decoration-color: var(--ink-3); }
  .state { flex: none; font-weight: 600; font-size: 12.5px; }
  .seg-note { margin-top: 16px; font-size: 14px; color: var(--ink-2); }

  .bench { margin-top: 44px; padding: 30px 32px 26px; border-radius: 22px; background: var(--surface); box-shadow: 0 0 0 1px var(--line); }
  .bench-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; }
  .seg-toggle { display: inline-flex; padding: 4px; border-radius: 12px; background: var(--panel); }
  .seg-toggle button { height: 34px; padding: 0 16px; border: 0; border-radius: 9px; background: none; font-size: 14px; font-weight: 600; color: var(--ink-2); cursor: pointer; }
  .seg-toggle button[aria-pressed="true"] { background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgb(0 0 0 / 0.12), 0 0 0 1px var(--line); }
  .legend { display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: 14px; color: var(--ink-2); }
  .legend span { display: inline-flex; align-items: center; gap: 8px; }
  .sw { width: 12px; height: 12px; border-radius: 4px; }
  .sw-local, .bar-local { background: var(--bar-local); }
  .sw-gh, .bar-gh { background: var(--bar-gh); }
  .bars { display: grid; gap: 22px; margin-top: 30px; }
  .bar-row { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 20px; align-items: center; }
  .bar-name { font-size: 15px; font-weight: 600; }
  .bar-pair { display: grid; gap: 6px; }
  .bar-line { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .bar { display: block; height: 14px; border-radius: 4px; flex: none; }
  .bar-val { font: 13px var(--mono); color: var(--ink-2); white-space: nowrap; }
  .bench-foot { margin-top: 28px; padding-top: 18px; border-top: 1px solid var(--line); font-size: 13.5px; color: var(--ink-3); }
  .bench-foot a { color: var(--ink-2); text-underline-offset: 3px; }

  .fit { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 44px; }
  .fit-col { padding: 28px; border-radius: 22px; background: var(--surface); box-shadow: 0 0 0 1px var(--line); }
  .fit-col h3 { display: flex; align-items: center; gap: 10px; font-size: 20px; letter-spacing: -0.02em; }
  .fit-dot { width: 10px; height: 10px; border-radius: 50%; }
  .fit-dot.ok { background: var(--ok); }
  .fit-dot.no { background: var(--ink-3); }
  .fit-col ul { display: grid; gap: 0; margin-top: 16px; }
  .fit-col li { padding: 13px 0; border-top: 1px solid var(--line); font-size: 15.5px; color: var(--ink-2); }

  .end { padding-bottom: 40px; }
  .end-in { padding: clamp(56px, 8vw, 96px) 32px; border-radius: 28px; background: var(--panel); text-align: center; position: relative; overflow: hidden; }
  .end-in::before { content: ""; position: absolute; inset: 0; background-image: linear-gradient(var(--grid) 1px, transparent 1px), linear-gradient(90deg, var(--grid) 1px, transparent 1px); background-size: 32px 32px; mask-image: radial-gradient(60% 80% at 50% 50%, #000, transparent 80%); -webkit-mask-image: radial-gradient(60% 80% at 50% 50%, #000, transparent 80%); pointer-events: none; }
  .end-in > * { position: relative; }
  .end h2 { margin-bottom: 32px; }
  .end .cta-row { justify-content: center; margin-top: 18px; }
  .end-note { margin-top: 22px; font-size: 14px; color: var(--ink-3); }

  @media (max-width: 960px) {
    .top-in { padding: 0 20px; }
    .nav .nav-x { display: none; }
    .hero { grid-template-columns: minmax(0, 1fr); gap: 44px; padding: 56px 24px 72px; }
    .block { padding-left: 24px; padding-right: 24px; }
    .lanes { grid-template-columns: minmax(0, 1fr); }
    .lane + .lane::before { top: -12px; left: 40px; width: 2px; height: 12px; }
    .commit-steps ol { grid-template-columns: minmax(0, 1fr); }
    .start-grid, .split { grid-template-columns: minmax(0, 1fr); gap: 36px; }
    .files, .fit { grid-template-columns: minmax(0, 1fr); }
  }
  @media (max-width: 640px) {
    .top-in { padding: 0 16px; }
    .nav .lang { padding: 6px 8px; }
    .hero { padding: 40px 16px 56px; }
    .lede { font-size: 17px; }
    .block { padding: 80px 16px 0; }
    .sub { font-size: 16.5px; }
    .install { font-size: 13px; padding-left: 14px; }
    .install-big { height: 54px; font-size: 13.5px; }
    .commit-steps, .bench { padding: 22px 18px; }
    .filecard, .segments, .fit-col, .lane { padding: 20px; }
    .bar-row { grid-template-columns: minmax(0, 1fr); gap: 8px; }
    .code { padding: 18px; font-size: 12.5px; }
    .row-file { display: none; }
    .node { margin-top: 8px; }
    .row-first .node { margin-top: 34px; }
    .row .row-sql { font-size: 12px; }
    .row-call { font-size: 12px; }
    .repo-bar, .repo-path { padding-left: 14px; padding-right: 14px; }
    .row { padding-right: 14px; padding-left: 2px; }
    .tab { padding: 0 10px; font-size: 13px; }
    .end-in { padding: 48px 18px; border-radius: 22px; }
    .end { padding-bottom: 8px; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; }
  }
`;
