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
              <span className="ln">저장하면</span> <span className="ln">커밋이 하나</span> <span className="ln">
                생겨요
                <span className="h1-dot" aria-hidden="true" />
              </span>
            </>,
            <>
              <span className="ln">Every save</span> <span className="ln">
                is a commit
                <span className="h1-dot" aria-hidden="true" />
              </span>
            </>,
          )}
        </h1>
        <p className="lede">
          {L(
            "GitDB는 앱 데이터를 GitHub 저장소에 넣어 두는 라이브러리예요. 테이블을 만들고 SQL로 찾아요. 따로 띄울 DB 서버는 없어요.",
            "GitDB keeps your app's data in a GitHub repo. You make tables and query them with SQL. There's no database server to run.",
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
  const [touched, setTouched] = useState(false);
  const commits = proof[mode];
  const log = commits.slice(0, step + 1).reverse();
  const pick = (i: number) => {
    setTouched(true);
    setStep(i);
  };
  return (
    <div className="proof" aria-label={L("저장할 때마다 생기는 커밋", "The commit each save makes")}>
      <div className="p-code">
        <p className="p-file">app.ts</p>
        <p className="p-line ctx">
          <span className="gut" aria-hidden="true" />
          <code>{openCall}</code>
        </p>
        <ol>
          {commits.map((c, i) => (
            <li key={c.call}>
              <button
                type="button"
                className={i === step ? "p-line on" : i > step ? "p-line later" : "p-line"}
                aria-pressed={i === step}
                onClick={() => pick(i)}
              >
                <span className="gut" aria-hidden="true">
                  {i === step ? "›" : ""}
                </span>
                <code>await {c.call}</code>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="p-log" aria-live="polite">
        <div className="p-head">
          <p className="p-where">
            you/my-app-db · main · <b>{L(`커밋 ${log.length}개`, log.length === 1 ? "1 commit" : `${log.length} commits`)}</b>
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
        <ol className={log.length > 1 || step < commits.length - 1 ? "graph" : "graph one"}>
          {step < commits.length - 1 && (
            <li className="c next">
              <p className="c-msg">
                <span className="node" aria-hidden="true" />
                <span>{L("다음 줄을 누르면 여기 하나 더 생겨요.", "Click the next line to add one here.")}</span>
              </p>
            </li>
          )}
          {log.map((c, i) => (
            <motion.li
              key={c.message}
              className={i === 0 ? "c now" : "c"}
              initial={touched && i === 0 ? { opacity: 0, y: -8 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease }}
            >
              <p className="c-msg">
                <span className="node" aria-hidden="true" />
                <code>{c.message}</code>
              </p>
              {i === 0 && (
                <ul className="p-files">
                  {c.files.map((f) => (
                    <li key={f.path}>
                      <p className="f-path">
                        <span className={f.status === "A" ? "st add" : "st"}>{f.status}</span>
                        <code>{short(f.path)}</code>
                      </p>
                      <p className={mode === "enc" ? "f-body enc" : f.path.endsWith("manifest.json") ? "f-body dim" : "f-body"}>
                        <code>{f.body}</code>
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </motion.li>
          ))}
        </ol>
      </div>
      <div className="p-foot">
        <p className="p-note">
          {L(
            "GitDB 0.1이 실제로 만든 커밋이에요. GitHub로 보내는 대신 메모리에 받아서 옮겼어요.",
            "Real commits from GitDB 0.1, caught in memory instead of sent to GitHub.",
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
          {L("테이블을 적고, 저장소를 알려 주면 돼요.", "Write down a table, point it at a repo.")}
        </h2>
        <p className="body">
          {L(
            "zod로 행 모양을 적고, 저장소 이름과 토큰을 넣어요. 서버가 없는 확장 프로그램이나 정적 웹에서도 이 코드 그대로 돌아가요.",
            "Describe a row with zod, then give it a repo name and a token. The same code runs in an extension or a static site with no server.",
          )}
        </p>
        <p className="body">
          {L(
            "남이 보면 안 되는 데이터는 키를 하나 더 넣어 암호화해요. 위에서 「암호화」를 눌러 보면 저장소에 남는 글자가 보여요.",
            "For private data, add a key and turn on encryption. Switch the panel above to Encrypted to see what the repo holds then.",
          )}
        </p>
        <p className="aside">
          {L(
            "브라우저용 코드는 fetch와 Web Crypto만 써요. 확장 프로그램에 내 토큰을 넣어 배포하진 마세요. 사용자마다 OAuth로 자기 토큰을 받아요.",
            "The browser build only needs fetch and Web Crypto. Don't ship your own token inside an extension. Have each user sign in with OAuth.",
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
          {L("가끔 바뀌는 데이터에 맞아요.", "For data that changes now and then.")}
        </h2>
      </motion.div>
      <motion.div className="prose" {...rise}>
        <p>
          {L(
            "확장 프로그램이나 작은 도구의 설정, 할 일, 기록 같은 거요. 한 번 열고 나면 읽기는 앱 안에서 끝나요. 저장은 GitHub를 몇 번 오가야 해서 몇 초 걸려요.",
            "Settings, todos and notes for an extension or a small tool. Once it's open, reads stay inside your app. A save makes a few trips to GitHub, so it takes seconds.",
          )}
        </p>
        <p>
          {L(
            "1초에 여러 번 저장하거나, 여러 곳에서 동시에 쓰거나, 큰 데이터를 훑어야 하면 다른 DB를 쓰세요. 사용자 본인 토큰으로도 닿으면 안 되는 값은 넣지 마세요.",
            "If you save many times a second, write from many places at once or scan big data, use another database. Keep out anything the user's own token must never reach.",
          )}
        </p>
        <p className="aside">
          {L(
            `${bench.date}에 ${bench.machine}에서 재 보니 ${bench.localRows}행에서 찾기는 ${bench.localSelectMs}ms, 실제 GitHub 저장소에 ${bench.ghRows}행 넣기는 ${bench.ghInsertS}초 걸렸어요. `,
            `Measured ${bench.date} on an ${bench.machine}: finding rows among ${bench.localRows} took ${bench.localSelectMs} ms, writing ${bench.ghRows} rows to a live GitHub repo took ${bench.ghInsertS} s. `,
          )}
          <a href={`${DOCS}/BENCHMARKS.md`}>{L("전체 결과", "Full results")}</a>
        </p>
      </motion.div>
    </section>
  );
}

const Page = styled.div`
  .h1 {
    font: 400 clamp(42px, 5.45vw, 76px) / 1.18 var(--head);
    letter-spacing: 0;
    font-kerning: normal;
  }
  .h1 .ln { display: inline-block; }
  .h1 .ln:nth-child(2) { color: var(--accent); }
  [data-lang="en"] & .h1 { line-height: 1.08; letter-spacing: 0.005em; }
  .h1-dot { display: inline-block; width: 0.2em; height: 0.2em; margin-left: 0.07em; border-radius: 50%; background: var(--accent); vertical-align: baseline; }

  .hero { padding: 72px 0 80px; display: grid; gap: 40px; }
  .hero-text { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(348px, 1fr); gap: 20px 48px; }
  .h1 { grid-column: 1 / -1; }
  .lede { max-width: 31em; color: var(--ink-2); font-size: 18px; line-height: 1.6; letter-spacing: -0.01em; text-wrap: pretty; }

  .install { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; min-width: 0; padding: 0 8px 0 20px; height: 56px; background: var(--wash); color: var(--ink); border-radius: ${radius.sm}px; box-shadow: inset 0 0 0 1px var(--line); }
  .install code { font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .install .dollar { color: var(--accent); margin-right: 12px; }
  .install .copy { flex: none; padding: 7px 12px; border: 0; border-radius: 6px; background: none; color: var(--ink-2); font: 500 13px/1 var(--sans); cursor: pointer; }
  .install .copy:hover { background: var(--sel); color: var(--ink); }

  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 24px; }
  .btn { font-weight: 600; color: var(--accent); text-underline-offset: 5px; }
  .btn:hover { color: var(--ink); }
  .quiet { color: var(--ink-2); font-size: 16px; text-decoration: underline; text-decoration-color: var(--line-2); text-underline-offset: 5px; }
  .quiet:hover { color: var(--ink); text-decoration-color: currentColor; }

  .proof { min-width: 0; background: var(--panel); border: 1px solid var(--line-2); border-radius: ${radius.md}px; font-size: 13px; line-height: 1.55; overflow: hidden; }
  [data-scheme="dark"] & .proof { border-color: var(--line); }
  .p-code {
    --ink: #fffaf2; --ink-2: #edeae6; --ink-3: #b6b5b0; --accent: #ff865a; --sel: #41342f;
    background: #1b1a19; padding: 24px 0;
  }
  @media (min-width: 961px) {
    .proof { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .p-foot { grid-column: 1 / -1; }
    .p-code .p-line { padding-block: 12px; font-size: 14px; }
    .p-code .p-file { padding-bottom: 20px; }
    .proof .p-log { padding: 24px; min-height: 340px; }
  }
  .p-file { padding: 0 20px 8px; color: var(--ink-3); font: 12px/1.4 var(--mono); }
  .p-line { display: grid; grid-template-columns: 28px minmax(0, 1fr); width: 100%; padding: 6px 20px 6px 0; border: 0; background: none; text-align: left; color: var(--ink-2); font: 13px/1.5 var(--mono); }
  button.p-line { cursor: pointer; }
  button.p-line:hover { color: var(--ink); background: var(--sel); }
  .p-line.on { background: var(--sel); color: var(--ink); }
  .p-line.ctx { color: var(--ink-3); }
  .p-line code { font-size: inherit; padding-left: 2ch; text-indent: -2ch; }
  .gut { text-align: center; color: var(--accent); font-weight: 700; }

  .p-line.later { color: var(--ink-3); }

  .p-log { padding: 16px 20px 20px; }
  .p-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .p-where { color: var(--ink-3); font: 12px/1.4 var(--mono); }
  .p-where b { color: var(--ink); font-weight: 600; }
  .graph { position: relative; margin-top: 14px; }
  .graph::before { content: ""; position: absolute; left: 4px; top: 10px; bottom: 10px; width: 1.5px; background: color-mix(in srgb, var(--accent) 45%, transparent); }
  .graph.one::before { display: none; }
  .c { position: relative; padding: 4px 0; }
  .c-msg { display: flex; align-items: center; gap: 14px; color: var(--ink-3); font: 13px/1.5 var(--mono); }
  .c.now .c-msg { color: var(--ink); font-weight: 600; font-size: 14px; }
  .node { position: relative; z-index: 1; width: 10px; height: 10px; flex: none; border-radius: 50%; background: var(--panel); box-shadow: inset 0 0 0 2px var(--accent); }
  .c.now .node { background: var(--accent); box-shadow: none; }
  .c.next .c-msg { color: var(--ink-3); font: 13px/1.5 var(--sans); }
  .c.next .node { box-shadow: none; border: 1.5px dashed color-mix(in srgb, var(--accent) 70%, transparent); }
  .p-files { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; margin: 10px 0 10px 24px; }
  .f-path { display: flex; gap: 10px; color: var(--ink-2); font: 12.5px/1.45 var(--mono); }
  .st { width: 12px; flex: none; color: var(--ink-3); font-weight: 700; }
  .st.add { color: var(--add); }
  .f-body { margin: 3px 0 0 22px; color: var(--ink); font: 13px/1.5 var(--mono); }
  .f-body.dim { color: var(--ink-3); }
  .f-body.enc { color: var(--ink-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .p-foot { padding: 12px 20px; border-top: 1px solid var(--line); background: var(--wash); }
  .seg { display: inline-flex; flex: none; padding: 2px; border: 1px solid var(--line-2); border-radius: ${radius.sm}px; }
  .seg button { padding: 4px 10px; border: 0; border-radius: 6px; background: none; color: var(--ink-2); font: 500 12.5px/1.3 var(--sans); cursor: pointer; }
  .seg button.on { background: var(--ink); color: var(--page); }
  .p-note { color: var(--ink-2); font-size: 13px; line-height: 1.45; }

  .row {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 64px;
    align-items: start;
    padding: 112px 0;
    border-top: 1px solid var(--line);
    scroll-margin-top: 60px;
  }
  .h2 { font: 700 clamp(26px, 2.4vw, 32px) / 1.3 var(--sans); letter-spacing: -0.015em; }
  [data-lang="ko"] & .h2 { letter-spacing: -0.03em; }
  .body { margin-top: 20px; color: var(--ink-2); font-size: 17px; line-height: 1.65; max-width: 30em; }
  .body + .body { margin-top: 12px; }
  .aside { margin-top: 24px; color: var(--ink-2); font-size: 14px; line-height: 1.6; max-width: 32em; }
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
    .p-log { min-height: 0; }
    .hero-text { display: block; }
    .lede, .actions { margin-top: 20px; }
    .install { max-width: 460px; margin-top: 24px; }
    .row { grid-template-columns: minmax(0, 1fr); gap: 36px; padding: 80px 0; }
  }
  @media (max-width: 640px) {
    .h1 { font-size: clamp(32px, 9vw, 48px); text-wrap: balance; }
    .hero { padding: 36px 0 64px; gap: 40px; }
    .lede { font-size: 17px; margin-top: 20px; }
    .install { margin-top: 28px; height: 52px; padding: 0 4px 0 16px; gap: 8px; }
    .install code { font-size: 14px; }
    .install .copy { min-height: 44px; padding: 0 12px; }
    .quiet { padding: 10px 0; }
    .p-code { padding-bottom: 8px; }
    .p-line { grid-template-columns: 22px minmax(0, 1fr); align-content: center; padding: 10px 14px 10px 0; font-size: 12px; }
    button.p-line { min-height: 44px; }
    .seg button { position: relative; }
    .seg button::after { content: ""; position: absolute; inset: -10px 0; }
    .snip-top .copy { position: relative; }
    .snip-top .copy::after { content: ""; position: absolute; inset: -10px -8px -12px; }
    .aside { font-size: 15px; }
    .aside a { display: inline-block; padding: 11px 0; margin: -11px 0; }
    #fit { gap: 20px; }
    .prose { padding-top: 0; }
    .p-file { padding-left: 14px; }
    .p-log { padding: 14px 14px 16px; }
    .p-files { margin-left: 24px; }
    .f-path { font-size: 12px; }
    .f-body { font-size: 12px; margin-left: 0; }
    .p-foot { padding: 12px 14px; }
    .p-head { flex-direction: column; align-items: flex-start; gap: 12px; }
    .p-head .seg { order: -1; }
    .c.now .c-msg { font-size: 13px; }
    .row { padding: 64px 0; }
    .prose p:not(.aside) { font-size: 17px; }
    .code { font-size: 12px; padding: 14px; white-space: pre-wrap; overflow-wrap: break-word; }
    .code .cl { display: block; padding-left: calc((var(--ind) + 2) * 1ch); text-indent: calc((var(--ind) + 2) * -1ch); }
  }
  @media (max-width: 380px) {
    .install { padding-left: 14px; }
    .install code { font-size: 13px; }
    .install .dollar { margin-right: 8px; }
    .install .copy { padding: 0 10px; }
  }
`;
