import { motion } from "motion/react";
import { useState } from "react";
import styled from "styled-components";

import { ease, motionPresets, radius } from "@axolotl/kit";

import { bench, DOCS, GITHUB, INSTALL, openCall, quickStart } from "./data";
import { GitdbLayout } from "./Layout";
import { Code, CopyButton, useL } from "./parts";
import { proof } from "./proof";

const { rise } = motionPresets;

export function GitdbHome() {
  return (
    <GitdbLayout>
      <Page>
        <Hero />
        <Start />
        <Fit />
      </Page>
    </GitdbLayout>
  );
}

function Hero() {
  const L = useL();
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="hero-text">
        <h1 id="hero-title" className="h1">
          {L(
            <>
              <span className="ln">DB 서버,</span> <span className="ln">이제 안</span> <span className="ln j">띄워도 돼요.</span>
            </>,
            <>
              <span className="ln">Skip the</span> <span className="ln">database server.</span>
            </>,
          )}
        </h1>
        <p className="lede">
          {L(
            "GitDB는 앱 데이터를 GitHub 저장소에 넣어 두는 라이브러리예요. 저장할 때마다 커밋이 하나 생겨요.",
            "GitDB keeps your app's tables in a GitHub repo. Every save is a commit you can open and read.",
          )}
        </p>
        <div className="install">
          <code>
            <span className="dollar" aria-hidden="true">
              $
            </span>
            {INSTALL}
          </code>
          <CopyButton text={INSTALL} />
        </div>
        <div className="actions">
          <a className="btn" href={GITHUB}>
            {L("GitHub에서 보기", "View on GitHub")}
          </a>
          <a className="quiet" href={`${DOCS}/API.md`}>
            {L("API 문서", "API docs")}
          </a>
        </div>
      </div>
      <Proof />
    </section>
  );
}

const short = (path: string) => path.replace(/0{10,}(\d+)/, (_, n: string) => `…${n.padStart(2, "0")}`);

function Proof() {
  const L = useL();
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<"plain" | "enc">("plain");
  const commits = proof[mode];
  const cur = commits[step]!;
  return (
    <div className="proof" aria-label={L("코드 한 줄과 그 줄이 만든 커밋", "A line of code and the commit it made")}>
      <div className="p-code">
        <p className="p-file">app.ts</p>
        <p className="p-line ctx">
          <span className="gut" aria-hidden="true" />
          <code>{openCall}</code>
        </p>
        <ol>
          {commits.map((c, i) => (
            <li key={c.call}>
              <button type="button" className={i === step ? "p-line on" : "p-line"} aria-pressed={i === step} onClick={() => setStep(i)}>
                <span className="gut" aria-hidden="true">
                  {i === step ? "›" : ""}
                </span>
                <code>await {c.call}</code>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="p-commit" aria-live="polite">
        <div className="p-head">
          <p className="p-msg">
            <span className="dot" aria-hidden="true" />
            <code>{cur.message}</code>
          </p>
          <div className="seg" role="group" aria-label={L("저장 방식", "Storage")}>
            <button type="button" className={mode === "plain" ? "on" : ""} aria-pressed={mode === "plain"} onClick={() => setMode("plain")}>
              {L("평문", "Plaintext")}
            </button>
            <button type="button" className={mode === "enc" ? "on" : ""} aria-pressed={mode === "enc"} onClick={() => setMode("enc")}>
              {L("암호화", "Encrypted")}
            </button>
          </div>
        </div>
        <p className="p-where">
          you/my-app-db · main · {L(`파일 ${cur.files.length}개`, `${cur.files.length} files`)}
        </p>
        <motion.ul key={`${mode}-${step}`} className="p-files" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, ease }}>
          {cur.files.map((f) => (
            <li key={f.path}>
              <p className="f-path">
                <span className={f.status === "A" ? "st add" : "st"}>{f.status}</span>
                <code>{short(f.path)}</code>
              </p>
              <p className={mode === "enc" ? "f-body enc" : f.path.endsWith("manifest.json") ? "f-body dim" : "f-body"}>
                <code>{mode === "enc" ? `${f.body.slice(0, 72)}…` : f.body}</code>
              </p>
            </li>
          ))}
        </motion.ul>
      </div>
      <div className="p-foot">
        <p className="p-note">
          {L(
            "줄을 누르면 그 줄이 만든 커밋이 보여요. GitDB 0.1이 만든 커밋 그대로예요. GitHub에 보내는 대신 메모리에 받아서 옮겼어요.",
            "Click a line to see the commit it made. These are GitDB 0.1's real commits, caught in memory instead of sent to GitHub.",
          )}
        </p>
      </div>
    </div>
  );
}

function Start() {
  const L = useL();
  return (
    <section className="row" id="start" aria-labelledby="start-title">
      <motion.div className="row-text" {...rise}>
        <h2 id="start-title" className="h2">
          {L("테이블 하나 정하면 시작이에요.", "Define a table. That's the setup.")}
        </h2>
        <p className="body">
          {L(
            "테이블 모양을 zod로 정하고, 저장소 이름과 토큰을 넣어요. 서버 없는 확장 프로그램이나 정적 웹에서도 그대로 돌아가요.",
            "Describe the table with zod, then give it a repo and a token. It runs as is in an extension or a static site with no server.",
          )}
        </p>
        <p className="body">
          {L(
            "남이 보면 안 되는 데이터는 키 하나를 더 넣어 암호화해요. 그러면 저장소엔 알아볼 수 없는 글자만 남아요.",
            "For private data, add a key and turn on encryption. The repo then holds nothing anyone can read.",
          )}
        </p>
        <p className="aside">
          {L(
            "브라우저용 코드는 fetch와 Web Crypto만 써요. 확장 프로그램에 내 토큰을 넣어 배포하진 마세요. 사용자가 OAuth로 자기 토큰을 주게 해요.",
            "The browser build only needs fetch and Web Crypto. Don't ship your own token inside an extension; let each user sign in with OAuth.",
          )}
        </p>
      </motion.div>
      <motion.div className="snippet" {...rise}>
        <div className="snip-top">
          <span>src/db.ts</span>
          <CopyButton text={quickStart} />
        </div>
        <Code src={quickStart} />
      </motion.div>
    </section>
  );
}

function Fit() {
  const L = useL();
  return (
    <section className="row" id="fit" aria-labelledby="fit-title">
      <motion.div className="row-text" {...rise}>
        <h2 id="fit-title" className="h2">
          {L("가끔 바뀌는 데이터에 잘 맞아요.", "Made for data that changes now and then.")}
        </h2>
      </motion.div>
      <motion.div className="prose" {...rise}>
        <p>
          {L(
            "확장 프로그램이나 작은 도구의 설정, 할 일, 기록 같은 거요. 한 번 열면 읽기는 앱 안에서 끝나서 몇 ms면 돼요. 저장은 GitHub API를 여러 번 오가서 몇 초 걸려요.",
            "Settings, todos and notes for an extension or a small tool. Once it's open, reads happen inside your app in milliseconds. A save goes back and forth with the GitHub API, so it takes seconds.",
          )}
        </p>
        <p>
          {L(
            "1초에도 여러 번 저장하거나, 여러 곳에서 동시에 쓰거나, 큰 데이터를 훑어야 하면 다른 DB가 나아요. 사용자에게도 보여선 안 되는 값은 넣지 마세요.",
            "If you save many times a second, have many writers at once or scan big data, use another database. Keep out anything the user's own token must never reach.",
          )}
        </p>
        <p className="aside">
          {L(
            `${bench.date}, ${bench.machine}에서 잰 값: 로컬 ${bench.localRows}행 조회 ${bench.localSelectMs}ms, 실제 GitHub 저장소에 ${bench.ghRows}행 넣기 ${bench.ghInsertS}초. `,
            `Measured ${bench.date} on an ${bench.machine}: a lookup over ${bench.localRows} local rows took ${bench.localSelectMs} ms, writing ${bench.ghRows} rows to a live GitHub repo took ${bench.ghInsertS} s. `,
          )}
          <a href={`${DOCS}/BENCHMARKS.md`}>{L("전체 결과", "Full results")}</a>
        </p>
      </motion.div>
    </section>
  );
}

const Page = styled.div`
  .h1 {
    font: 800 clamp(60px, 7.4vw, 108px) / 0.9 var(--display);
    font-stretch: 75%;
    letter-spacing: -0.012em;
  }
  .h1 .ln { display: block; }
  [data-lang="ko"] & .h1 {
    font-size: clamp(46px, 5.6vw, 80px);
    line-height: 1.1;
    letter-spacing: -0.045em;
  }

  .hero {
    display: grid;
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
    gap: 56px;
    align-items: center;
    min-height: min(calc(100svh - 60px), 760px);
    padding: 40px 0 64px;
  }
  .lede { margin-top: 28px; max-width: 27em; color: var(--ink-2); font-size: 19px; line-height: 1.6; letter-spacing: -0.01em; }

  .install { display: flex; align-items: center; justify-content: space-between; gap: 16px; max-width: 460px; margin-top: 36px; padding: 0 8px 0 20px; height: 56px; background: var(--wash); color: var(--ink); border-radius: ${radius.sm}px; box-shadow: inset 0 0 0 1px var(--line); }
  .install code { font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .install .dollar { color: var(--accent); margin-right: 12px; }
  .install .copy { flex: none; padding: 7px 12px; border: 0; border-radius: 6px; background: none; color: var(--ink-2); font: 500 13px/1 var(--sans); cursor: pointer; }
  .install .copy:hover { background: var(--sel); color: var(--ink); }

  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 24px; margin-top: 20px; }
  .btn { display: inline-flex; align-items: center; height: 48px; padding: 0 22px; border-radius: ${radius.sm}px; background: var(--accent); color: var(--on-accent); font-weight: 600; font-size: 16px; text-decoration: none; }
  .btn:hover { background: color-mix(in srgb, var(--accent) 88%, var(--ink)); }
  .quiet { color: var(--ink-2); font-size: 16px; text-decoration: underline; text-decoration-color: var(--line-2); text-underline-offset: 5px; }
  .quiet:hover { color: var(--ink); text-decoration-color: currentColor; }

  .proof { min-width: 0; background: var(--panel); border: 1px solid var(--line-2); border-radius: ${radius.md}px; font-size: 13px; line-height: 1.55; overflow: hidden; }
  [data-scheme="dark"] & .proof { border-color: var(--line); }
  .p-code { padding: 14px 0 12px; border-bottom: 1px solid var(--line); }
  .p-file { padding: 0 20px 8px; color: var(--ink-3); font: 12px/1.4 var(--mono); }
  .p-line { display: grid; grid-template-columns: 28px minmax(0, 1fr); width: 100%; padding: 6px 20px 6px 0; border: 0; background: none; text-align: left; color: var(--ink-2); font: 13px/1.5 var(--mono); }
  button.p-line { cursor: pointer; }
  button.p-line:hover { color: var(--ink); background: var(--sel); }
  .p-line.on { background: var(--sel); color: var(--ink); }
  .p-line.ctx { color: var(--ink-3); }
  .p-line code { font-size: inherit; padding-left: 2ch; text-indent: -2ch; }
  .gut { text-align: center; color: var(--accent); font-weight: 700; }

  .p-commit { padding: 18px 20px 20px; min-height: 236px; }
  .p-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .p-msg { display: flex; align-items: center; gap: 10px; font: 600 14px/1.4 var(--mono); color: var(--ink); }
  .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--accent); flex: none; }
  .p-where { margin: 4px 0 0 19px; color: var(--ink-3); font: 12px/1.4 var(--mono); }
  .p-files { display: grid; gap: 12px; margin: 16px 0 0 19px; }
  .f-path { display: flex; gap: 10px; color: var(--ink-2); font: 12.5px/1.45 var(--mono); }
  .st { width: 12px; flex: none; color: var(--ink-3); font-weight: 700; }
  .st.add { color: var(--add); }
  .f-body { margin: 3px 0 0 22px; color: var(--ink); font: 13px/1.5 var(--mono); }
  .f-body.dim { color: var(--ink-3); }
  .f-body.enc { color: var(--ink-3); word-break: break-all; }

  .p-foot { padding: 12px 20px; border-top: 1px solid var(--line); background: var(--wash); }
  .seg { display: inline-flex; flex: none; padding: 2px; border: 1px solid var(--line-2); border-radius: ${radius.sm}px; }
  .seg button { padding: 4px 10px; border: 0; border-radius: 6px; background: none; color: var(--ink-2); font: 500 12.5px/1.3 var(--sans); cursor: pointer; }
  .seg button.on { background: var(--ink); color: var(--page); }
  .p-note { color: var(--ink-3); font-size: 12px; line-height: 1.45; }

  .row {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 64px;
    align-items: start;
    padding: 112px 0;
    border-top: 1px solid var(--line);
    scroll-margin-top: 60px;
  }
  .h2 { font: 800 clamp(36px, 3.8vw, 52px) / 0.98 var(--display); font-stretch: 75%; letter-spacing: -0.008em; }
  [data-lang="ko"] & .h2 { font-size: clamp(30px, 3vw, 40px); line-height: 1.22; letter-spacing: -0.04em; }
  .body { margin-top: 20px; color: var(--ink-2); font-size: 17px; line-height: 1.65; max-width: 30em; }
  .body + .body { margin-top: 12px; }
  .aside { margin-top: 24px; color: var(--ink-3); font-size: 14px; line-height: 1.6; max-width: 32em; }
  .aside a { color: var(--ink-2); text-underline-offset: 4px; }

  .snippet { min-width: 0; background: var(--panel); border: 1px solid var(--line); border-radius: ${radius.md}px; overflow: hidden; }
  .snip-top { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px 10px 20px; border-bottom: 1px solid var(--line); color: var(--ink-3); font: 12px/1.4 var(--mono); }
  .snip-top .copy { padding: 5px 10px; border: 1px solid var(--line-2); border-radius: 6px; background: none; color: var(--ink-2); font: 500 12px/1 var(--sans); cursor: pointer; }
  .snip-top .copy:hover { color: var(--ink); }
  .code { margin: 0; padding: 18px 20px 20px; overflow-x: auto; font-size: 13px; line-height: 1.65; color: var(--ink); }
  .tk-kw { color: var(--accent); }
  .tk-st { color: var(--add); }
  .tk-fn { color: var(--ink); font-weight: 600; }
  .tk-cm, .tk-nm { color: var(--ink-3); }

  .prose { display: grid; gap: 16px; max-width: 36em; padding-top: 6px; }
  .prose p:not(.aside) { color: var(--ink-2); font-size: 18px; line-height: 1.65; }
  .prose .aside { margin-top: 8px; }

  @media (max-width: 960px) {
    .hero { grid-template-columns: minmax(0, 1fr); min-height: 0; gap: 48px; padding: 48px 0 72px; }
    .row { grid-template-columns: minmax(0, 1fr); gap: 36px; padding: 80px 0; }
  }
  @media (max-width: 640px) {
    .h1 { font-size: 64px; }
    [data-lang="ko"] & .h1 { font-size: 44px; }
    [data-lang="ko"] & .h1 .ln:nth-child(2) { display: inline; }
    .h1 .ln.j { display: inline; }
    .hero { padding: 36px 0 64px; gap: 40px; }
    .lede { font-size: 17px; margin-top: 20px; }
    .install { margin-top: 28px; height: 52px; padding-left: 16px; }
    .install code { font-size: 14px; }
    .p-line { grid-template-columns: 22px minmax(0, 1fr); padding-right: 14px; font-size: 12px; }
    .p-file { padding-left: 14px; }
    .p-commit { padding: 16px 14px 18px; min-height: 0; }
    .p-files { margin-left: 0; }
    .p-where { margin-left: 19px; }
    .f-body { font-size: 12px; margin-left: 22px; }
    .p-foot { padding: 12px 14px; }
    .p-head { flex-direction: column; align-items: flex-start; gap: 12px; }
    .p-head .seg { order: -1; }
    .p-msg { font-size: 13px; }
    .row { padding: 64px 0; }
    .prose p:not(.aside) { font-size: 17px; }
    .code { font-size: 12px; padding: 14px; white-space: pre-wrap; overflow-wrap: anywhere; }
  }
`;
