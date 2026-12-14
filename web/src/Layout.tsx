import { useEffect, type ReactNode } from "react";
import styled, { createGlobalStyle, useTheme } from "styled-components";

import { fonts, Link, radius, SiteFooter, useRoute, usePrefs } from "@axolotl/kit";

import { DOCS, GITHUB, NPM } from "./data";
import { fontFace, gitdb, gitdbCss } from "./design";
import { Mark, useL, useLang, Wordmark } from "./parts";

function useInitialHash() {
  useEffect(() => {
    const hash = useRoute.getState().hash;
    if (hash.length > 1 && history.state?.y == null)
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
            <span>GitDB</span>
          </Link>
          <nav className="nav" aria-label={L("사이트", "Site")}>
            <a className="nav-x hide-s" href="#start">
              {L("쓰는 법", "Usage")}
            </a>
            <a className="nav-x hide-s" href={`${DOCS}/API.md`}>
              {L("문서", "Docs")}
            </a>
            <a className="nav-x" href={GITHUB}>
              GitHub
            </a>
            <button type="button" className="nav-x" lang={other} onClick={() => setLang(other)}>
              {lang === "ko" ? "EN" : "한국어"}
            </button>
          </nav>
        </div>
      </header>
      <main id="main">{children}</main>
      <SiteFooter
        lang={lang}
        width={1200}
        brand={
          <Link className="foot-brand" href="/gitdb" aria-label="GitDB">
            <Wordmark />
          </Link>
        }
        line={L("앱 데이터를 GitHub 저장소에 커밋으로 저장해요.", "Keeps your app's data in a GitHub repo, one commit per save.")}
        nav={
          <>
            <a href={GITHUB}>{L("소스 코드", "Source code")}</a>
            <a href={NPM}>npm</a>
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
  ${fontFace}
  html, body { overflow-x: clip; }
  html body {
    background: ${(p) => gitdb[p.$scheme].page};
    color: ${(p) => gitdb[p.$scheme].ink};
    font: 16px/1.6 ${fonts.text};
    word-break: ${(p) => (p.$lang === "ko" ? "keep-all" : "normal")};
    overflow-wrap: ${(p) => (p.$lang === "ko" ? "anywhere" : "normal")};
  }
`;

const Root = styled.div`
  ${gitdbCss}

  color: var(--ink);
  font: 16px/1.6 var(--sans);
  -webkit-font-smoothing: antialiased;

  h1, h2, h3 { margin: 0; text-wrap: balance; }
  p { margin: 0; text-wrap: pretty; }
  a { color: inherit; }
  ul, ol { margin: 0; padding: 0; list-style: none; }
  pre, code { font-family: var(--mono); }
  button { font: inherit; color: inherit; }
  a:focus-visible, button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .skip { position: absolute; left: -999px; top: 8px; z-index: 30; padding: 6px 10px; background: var(--ink); color: var(--page); }
  .skip:focus { left: 8px; }

  .wordmark { display: inline-flex; align-items: center; gap: 10px; font: 700 18px/1 var(--display); letter-spacing: -0.01em; }
  .wordmark .mark { width: 26px; height: 26px; display: block; }

  .top { position: sticky; top: 0; z-index: 20; background: color-mix(in srgb, var(--page) 88%, transparent); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-bottom: 1px solid var(--line); }
  .top-in { display: flex; align-items: center; justify-content: space-between; gap: 16px; max-width: 1200px; height: 60px; margin: 0 auto; padding: 0 32px; }
  .brand { display: inline-flex; align-items: center; gap: 10px; text-decoration: none; font: 700 17px/1 var(--display); letter-spacing: -0.01em; }
  .brand .mark { width: 24px; height: 24px; flex: none; display: block; }
  .nav { display: flex; align-items: center; gap: 2px; font-size: 14.5px; }
  .nav-x { padding: 6px 10px; border: 0; border-radius: ${radius.sm}px; background: none; color: var(--ink-2); text-decoration: none; cursor: pointer; }
  .nav-x:hover { color: var(--ink); background: var(--sel); }

  main { max-width: 1200px; margin: 0 auto; padding: 0 32px; }

  @media (max-width: 640px) {
    .top-in, main { padding-left: 20px; padding-right: 20px; }
    .top-in { height: 54px; padding-left: max(20px, env(safe-area-inset-left)); padding-right: max(20px, env(safe-area-inset-right)); }
    .top { padding-top: env(safe-area-inset-top); }
    .brand { padding: 10px 0; margin: -10px 0; }
    .nav-x { display: inline-flex; align-items: center; min-height: 44px; padding-top: 0; padding-bottom: 0; }
    .hide-s { display: none; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; }
  }
`;
