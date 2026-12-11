import { motion } from "motion/react";
import { useState } from "react";

import { ease, motionPresets } from "@axolotl/kit";

import { bench, calls, DOCS, encBlob, encManifest, GITHUB, INSTALL, log, logJson, manifestJson, NPM, quickCli, quickCliEn, quickEnc, quickPlain, seg, type Mode } from "./data";
import { GitdbLayout } from "./Layout";
import { Code, CopyButton, useL } from "./parts";

const { rise, enter, item } = motionPresets;

export function GitdbHome() {
  return (
    <GitdbLayout>
      <Hero />
      <Flow />
      <Start />
      <Files />
      <Boundary />
      <Speed />
      <Fit />
      <End />
    </GitdbLayout>
  );
}

function Install({ big }: { big?: boolean }) {
  return (
    <div className={big ? "install install-big" : "install"}>
      <span className="prompt" aria-hidden="true">
        $
      </span>
      <code>{INSTALL}</code>
      <CopyButton text={INSTALL} />
    </div>
  );
}

function Hero() {
  const L = useL();
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <motion.p className="tag" {...enter(0)}>
          <span className="dot" aria-hidden="true" />
          @3xhaust/gitdb 0.1 · MIT
        </motion.p>
        <motion.h1 id="hero-title" {...enter(1)}>
          <span className="ln">{L("DB 서버,", "Skip the")}</span>
          <span className="ln">{L("이제 안 띄워도 돼요.", "database server.")}</span>
        </motion.h1>
        <motion.p className="lede" {...enter(2)}>
          {L(
            "GitDB는 앱 데이터를 GitHub 저장소에 저장하는 라이브러리예요. todos.upsert()를 부르면 저장소에 커밋이 하나 생겨요.",
            "GitDB keeps your app's tables in a GitHub repo. Call todos.upsert() and a commit shows up there.",
          )}
        </motion.p>
        <motion.div className="hero-cta" {...enter(3)}>
          <Install />
          <div className="cta-row">
            <a className="btn btn-ink" href={GITHUB}>
              GitHub
            </a>
            <a className="btn" href={`${DOCS}/API.md`}>
              {L("API 문서", "API docs")}
            </a>
          </div>
        </motion.div>
      </div>
      <motion.div className="hero-visual" {...enter(2)}>
        <RepoLog />
      </motion.div>
    </section>
  );
}

function RepoLog() {
  const L = useL();
  return (
    <figure className="repo" aria-label={L("GitDB가 저장소에 남긴 변경 기록", "The change log GitDB wrote to the repository")}>
      <div className="repo-bar">
        <span className="repo-name">your-github-user/my-extension-db</span>
        <span className="repo-branch">main</span>
      </div>
      <div className="repo-path">
        <span>gitdb/v1/log/</span>
        <span className="muted">{L("변경 8개", "8 changes")}</span>
      </div>
      <ol className="repo-rows">
        {log.map((row, i) => {
          const first = i === 0 || log[i - 1]!.call !== row.call;
          return (
            <motion.li
              key={row.seq}
              className={first ? "row row-first" : "row"}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.5 + i * 0.12, ease }}
            >
              <span className="rail" aria-hidden="true">
                <span className={row.seq === 8 ? "node node-head" : "node"} />
              </span>
              <span className="row-body">
                {first && <span className="row-call">{calls[row.call]}</span>}
                <span className="row-file">{seg(row.seq)}.json</span>
                <Code src={row.sql} lang="sql" className="row-sql" />
              </span>
            </motion.li>
          );
        })}
      </ol>
      <motion.div className="repo-foot" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 1.6, ease }}>
        <span className="mono">manifest.json</span>
        <span className="seq">sequence 8</span>
      </motion.div>
      <figcaption className="sr-only">
        {L(
          "upsert 세 번과 deleteWhere 한 번을 실제로 돌렸더니 저장소에 SQL 8줄이 남았어요.",
          "A real run: three upserts and one deleteWhere left eight lines of SQL in the repo.",
        )}
      </figcaption>
    </figure>
  );
}

function Flow() {
  const L = useL();
  const steps = [
    ["read ref", L("브랜치의 마지막 커밋을 찾아요", "Find the latest commit on the branch")],
    ["read base commit", L("그 커밋을 읽어요", "Read it")],
    ["create tree", L("바뀐 파일을 한데 묶어요", "Put the changed files together")],
    ["create commit", L("커밋을 하나 만들어요", "Make one commit")],
    ["update ref", L("브랜치를 앞으로 옮겨요. 덮어쓰지 않아요", "Move the branch forward, never force")],
  ];
  return (
    <section className="block" id="how" aria-labelledby="how-title">
      <motion.div className="head" {...rise}>
        <p className="kicker">{L("저장되는 방식", "How it saves")}</p>
        <h2 id="how-title">{L("저장할 때마다 커밋이 하나씩 쌓여요.", "Every save is a commit.")}</h2>
        <p className="sub">
          {L(
            "쿼리는 내 앱 안에서 돌아요. 바뀐 줄만 GitHub에 올리고, 다음에 열 때 그 기록을 처음부터 다시 실행해요.",
            "Queries run inside your app. Only the changes go to GitHub, and the next time you open the database they play back in order.",
          )}
        </p>
      </motion.div>

      <div className="lanes">
        {[
          [L("내 앱", "Your app"), L("확장 프로그램이든 정적 웹이든 돼요", "An extension, a static site, an agent"), "todos.upsert(…)"],
          ["GitDB", L("테이블과 SQL을 앱 안에서 돌려요", "Runs your tables and SQL in the app"), "INSERT INTO todos …"],
          ["GitHub", L("저장소가 데이터를 들고 있어요", "The repo holds the data"), "gitdb/v1/log/…json"],
        ].map(([t, d, c], i) => (
          <motion.div className="lane" key={t} {...item(i)}>
            <span className="lane-n">0{i + 1}</span>
            <h3>{t}</h3>
            <p>{d}</p>
            <code>{c}</code>
          </motion.div>
        ))}
      </div>

      <motion.div className="commit-steps" {...rise}>
        <p className="steps-title">{L("한 번 저장할 때 일어나는 일", "What one save does")}</p>
        <ol>
          {steps.map(([api, text], i) => (
            <motion.li key={api} {...item(i)}>
              <code>{api}</code>
              <span>{text}</span>
            </motion.li>
          ))}
        </ol>
        <p className="steps-note">
          {L(
            "그사이 다른 곳에서 먼저 저장했으면, 최신 커밋에서 다시 시도해요.",
            "If someone else saved first, it tries again from their commit.",
          )}
        </p>
      </motion.div>
    </section>
  );
}

function Start() {
  const L = useL();
  const tabs = [
    { id: "plain", label: L("평문", "Plaintext"), src: quickPlain, lang: "ts" as const },
    { id: "enc", label: L("암호화", "Encrypted"), src: quickEnc, lang: "ts" as const },
    { id: "cli", label: "Node · CLI", src: L(quickCli, quickCliEn), lang: "sh" as const },
  ];
  const [tab, setTab] = useState("plain");
  const cur = tabs.find((t) => t.id === tab) ?? tabs[0]!;
  return (
    <section className="block start" id="start" aria-labelledby="start-title">
      <div className="start-grid">
        <motion.div className="head" {...rise}>
          <p className="kicker">{L("시작하기", "Get started")}</p>
          <h2 id="start-title">{L("서버 없는 앱에서도 그대로 돼요.", "Works in apps with no server.")}</h2>
          <p className="sub">
            {L(
              "브라우저용 코드는 fetch와 Web Crypto만 써요. 확장 프로그램 서비스 워커에서도 돌아가요.",
              "The browser build only needs fetch and Web Crypto, so it runs in an extension's service worker too.",
            )}
          </p>
          <ul className="checks">
            <li>{L("테이블마다 zod로 행 모양을 정해요", "Each table checks its rows with zod")}</li>
            <li>{L("insert, upsert, select, deleteWhere로 읽고 써요", "Read and write with insert, upsert, select, deleteWhere")}</li>
            <li>{L("done = false 같은 조회는 인덱스를 타요", "Lookups like done = false use an index")}</li>
            <li>{L("조인이나 집계가 필요하면 SQL을 직접 써도 돼요", "Write SQL yourself when you need a join or a count")}</li>
          </ul>
          <p className="warn">
            {L(
              "확장 프로그램에 내 개인 토큰을 넣어 배포하면 안 돼요. 사용자가 OAuth로 자기 토큰을 주게 해요.",
              "Never ship your own token inside an extension. Let each user sign in with OAuth.",
            )}
          </p>
        </motion.div>
        <motion.div className="editor" {...rise}>
          <div className="tabs" role="tablist" aria-label={L("예제", "Examples")}>
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={t.id === tab}
                className={t.id === tab ? "tab on" : "tab"}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
            <CopyButton text={cur.src} className="copy copy-tab" />
          </div>
          <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
            <Code src={cur.src} lang={cur.lang} />
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

function Files() {
  const L = useL();
  return (
    <section className="block" id="files" aria-labelledby="files-title">
      <motion.div className="head" {...rise}>
        <p className="kicker">{L("저장소를 열어 보면", "Open the repo")}</p>
        <h2 id="files-title">{L("바뀐 데이터도 코드처럼 diff로 봐요.", "Review data changes like code.")}</h2>
        <p className="sub">
          {L(
            "평문으로 두면 저장소에서 JSON 파일을 그대로 읽을 수 있어요. 남이 보면 안 되는 데이터는 암호화해요. 그러면 GitHub에도 알아볼 수 없는 글자만 남아요.",
            "In plaintext, every change is a JSON file you can open in the repo. For anything private, turn on encryption and GitHub only sees noise.",
          )}
        </p>
      </motion.div>
      <div className="files">
        <motion.article className="filecard" {...item(0)}>
          <header>
            <h3>{L("평문", "Plaintext")}</h3>
            <span className="pill">GitHubFetchPlaintextStore</span>
          </header>
          <ul className="tree">
            <li>gitdb/v1/</li>
            <li className="t1 hl">manifest.json</li>
            <li className="t1">log/</li>
            <li className="t2">00000000000000000001.json</li>
            <li className="t2 hl">00000000000000000003.json</li>
          </ul>
          <p className="file-label">manifest.json</p>
          <Code src={manifestJson} lang="json" />
          <p className="file-label">log/00000000000000000003.json</p>
          <Code src={logJson} lang="json" />
        </motion.article>
        <motion.article className="filecard" {...item(1)}>
          <header>
            <h3>{L("암호화", "Encrypted")}</h3>
            <span className="pill">AES-GCM</span>
          </header>
          <ul className="tree">
            <li>gitdb/v1/</li>
            <li className="t1 hl">manifest.enc</li>
            <li className="t1">log/</li>
            <li className="t2">00000000000000000001.enc</li>
            <li className="t2 hl">00000000000000000002.enc</li>
          </ul>
          <p className="file-label">manifest.enc</p>
          <pre className="code cipher">
            <code>{encManifest}</code>
          </pre>
          <p className="file-label">log/00000000000000000002.enc</p>
          <pre className="code cipher">
            <code>{encBlob}</code>
          </pre>
          <p className="file-note">
            {L(
              "위 파일에도 INSERT 한 줄이 들어 있어요. 키는 gitdb keygen으로 만들고 저장소 밖에 둬요. 브라우저에서는 Web Crypto로 같은 파일을 읽어요.",
              "That file holds one INSERT too. Make the key with gitdb keygen and keep it out of the repo. Browsers read the same files with Web Crypto.",
            )}
          </p>
        </motion.article>
      </div>
    </section>
  );
}

function Boundary() {
  const L = useL();
  const open = [
    L("manifest.json을 읽어요", "Read manifest.json"),
    L("스냅샷은 순번이 맞을 때만 써요", "Use a snapshot only if its number matches"),
    L("아니면 적힌 로그만 차례로 다시 실행해요", "Otherwise play back the listed logs in order"),
    L("다 읽은 행으로 인덱스를 다시 만들어요", "Rebuild the indexes from the rows"),
  ];
  return (
    <section className="block boundary" aria-labelledby="boundary-title">
      <div className="split">
        <motion.div className="head" {...rise}>
          <p className="kicker">{L("다시 열 때", "When you reopen")}</p>
          <h2 id="boundary-title">{L("저장하다 끊겨도 데이터가 안 꼬여요.", "A cut-off save won't mess up your data.")}</h2>
          <p className="sub">
            {L(
              "변경은 manifest.json에 이름이 올라가야 확정돼요. 중간에 끊겨서 남은 파일은 열 때 그냥 건너뛰어요.",
              "A change counts only once manifest.json lists it. Files left behind by a cut-off save are skipped when you open the database.",
            )}
          </p>
          <ol className="open-steps">
            {open.map((s, i) => (
              <motion.li key={i} {...item(i)}>
                <span className="n">{i + 1}</span>
                {s}
              </motion.li>
            ))}
          </ol>
        </motion.div>
        <motion.div className="segments" {...rise} aria-label={L("manifest.json과 로그 파일", "manifest.json and log files")}>
          <div className="seg-manifest">
            <span className="mono">manifest.json</span>
            <span className="seq">sequence 3</span>
          </div>
          <ul>
            {[1, 2, 3].map((n) => (
              <li key={n} className="seg on">
                                <span className="mono">{seg(n)}.json</span>
                <span className="state">{L("읽어요", "Read")}</span>
              </li>
            ))}
            <li className="seg off">
                            <span className="mono">{seg(4)}.json</span>
              <span className="state">{L("건너뛰어요", "Skipped")}</span>
            </li>
          </ul>
          <p className="seg-note">{L("4번은 끊긴 저장이 남긴 파일이라 manifest.json에 없어요.", "File 4 was left by a cut-off save, so manifest.json never lists it.")}</p>
        </motion.div>
      </div>
    </section>
  );
}

const fmt = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : ms >= 10 ? `${Math.round(ms)}ms` : `${ms.toFixed(2)}ms`);

function Speed() {
  const L = useL();
  const [where, setWhere] = useState<"plain" | "enc">("plain");
  const pair: [Mode, Mode] = where === "plain" ? ["local", "gh"] : ["localEnc", "ghEnc"];
  const max = Math.log10(20000);
  const min = Math.log10(0.3);
  const w = (ms: number) => `${Math.max(2, ((Math.log10(ms) - min) / (max - min)) * 84)}%`;
  return (
    <section className="block" id="speed" aria-labelledby="speed-title">
      <motion.div className="head" {...rise}>
        <p className="kicker">{L("속도", "Speed")}</p>
        <h2 id="speed-title">{L("열어 둔 뒤엔 바로 읽고, 저장은 몇 초 걸려요.", "Once open, reads are instant. Saves take seconds.")}</h2>
        <p className="sub">
          {L(
            "열어 둔 데이터는 앱 안에서 읽어서 몇 ms면 돼요. GitHub에 저장하거나 GitHub에서 새로 읽을 땐 API 왕복과 커밋 시간이 그대로 들어가요.",
            "Data you already opened is read inside your app in milliseconds. Saving to GitHub, or reading fresh from it, costs an API round trip and a commit.",
          )}
        </p>
      </motion.div>
      <motion.div className="bench" {...rise}>
        <div className="bench-top">
          <div className="seg-toggle" role="group" aria-label={L("저장 방식", "Storage")}>
            <button type="button" aria-pressed={where === "plain"} onClick={() => setWhere("plain")}>
              {L("평문", "Plaintext")}
            </button>
            <button type="button" aria-pressed={where === "enc"} onClick={() => setWhere("enc")}>
              {L("암호화", "Encrypted")}
            </button>
          </div>
          <div className="legend">
            <span>
              <i className="sw sw-local" />
              {L(`로컬 · 행 ${bench.localRows}개`, `Local · ${bench.localRows} rows`)}
            </span>
            <span>
              <i className="sw sw-gh" />
              {L(`실제 GitHub 저장소 · 행 ${bench.ghRows}개`, `Live GitHub repo · ${bench.ghRows} rows`)}
            </span>
          </div>
        </div>
        <div className="bars">
          {bench.ops.map((op) => (
            <div className="bar-row" key={op.en}>
              <span className="bar-name">{L(op.ko, op.en)}</span>
              <div className="bar-pair">
                {pair.map((m, j) => (
                  <div className="bar-line" key={m}>
                    <motion.span
                      className={j === 0 ? "bar bar-local" : "bar bar-gh"}
                      initial={{ width: 0 }}
                      whileInView={{ width: w(op.t[m]) }}
                      animate={{ width: w(op.t[m]) }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.8, ease }}
                    />
                    <span className="bar-val">{fmt(op.t[m])}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="bench-foot">
          {L(
            `${bench.date}에 쟀어요 · ${bench.machine} · 로그 눈금 · 전체 표는 `,
            `Measured ${bench.date} · ${bench.machine} · log scale · full tables in `,
          )}
          <a href={`${DOCS}/BENCHMARKS.md`}>docs/BENCHMARKS.md</a>
        </p>
      </motion.div>
    </section>
  );
}

function Fit() {
  const L = useL();
  const good = [
    L("앱마다 DB 저장소를 하나씩 두고 싶을 때", "You want one database repo per app"),
    L("확장 프로그램이나 정적 웹처럼 서버가 없는 앱", "An extension, a static site, an agent, a small tool"),
    L("설정, 할 일, 기록처럼 가끔 바뀌는 데이터", "Data that changes now and then: settings, todos, notes"),
    L("바뀐 이력을 Git 기록으로 남기고 싶을 때", "You want the history to just be Git history"),
  ];
  const bad = [
    L("1초에도 여러 번 저장하는 서비스", "A service that saves many times a second"),
    L("여러 곳에서 동시에 빠르게 저장해야 할 때", "Many writers who all need to be fast"),
    L("큰 데이터를 훑는 분석 쿼리", "Big analytics queries"),
    L("비밀 키처럼 사용자 토큰에 닿으면 안 되는 데이터", "Secrets, or anything a user's token must never reach"),
  ];
  return (
    <section className="block" aria-labelledby="fit-title">
      <motion.div className="head" {...rise}>
        <p className="kicker">{L("잘 맞는 곳", "Where it fits")}</p>
        <h2 id="fit-title">{L("작은 앱이라면 저장소 하나로 충분해요.", "For a small app, one repo is enough.")}</h2>
      </motion.div>
      <div className="fit">
        <motion.div className="fit-col" {...item(0)}>
          <h3>
            <span className="fit-dot ok" aria-hidden="true" />
            {L("잘 맞아요", "Good fit")}
          </h3>
          <ul>
            {good.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </motion.div>
        <motion.div className="fit-col" {...item(1)}>
          <h3>
            <span className="fit-dot no" aria-hidden="true" />
            {L("이럴 땐 다른 DB가 나아요", "Pick another database for")}
          </h3>
          <ul>
            {bad.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </motion.div>
      </div>
    </section>
  );
}

function End() {
  const L = useL();
  return (
    <section className="block end" aria-labelledby="end-title">
      <motion.div className="end-in" {...rise}>
        <h2 id="end-title">{L("저장소 하나 만들면 준비 끝이에요.", "Make a repo. That's the setup.")}</h2>
        <Install big />
        <div className="cta-row">
          <a className="btn btn-ink" href={GITHUB}>
            {L("GitHub에서 보기", "View on GitHub")}
          </a>
          <a className="btn" href={NPM}>
            npm
          </a>
          <a className="btn" href={`${DOCS}/ARCHITECTURE.md`}>
            {L("설계 문서", "Architecture")}
          </a>
        </div>
        <p className="end-note">{L("MIT 라이선스 · 브라우저와 Node 20.19 이상", "MIT license · Browsers and Node 20.19+")}</p>
      </motion.div>
    </section>
  );
}

