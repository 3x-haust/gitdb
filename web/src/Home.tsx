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
          <span className="ln">{L("GitHub 저장소가", "Your GitHub repo")}</span>
          <span className="ln">{L("곧 데이터베이스예요.", "is the database.")}</span>
        </motion.h1>
        <motion.p className="lede" {...enter(2)}>
          {L(
            "테이블, SQL, 트랜잭션을 서버 없이 써요. 쓰는 것마다 저장소에 커밋으로 남아요.",
            "Tables, SQL and transactions with no server to run. Every write lands in your repository as a commit.",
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
          "upsert 세 번과 deleteWhere 한 번이 SQL 변경 8개로 저장소에 남은 실제 기록이에요.",
          "A real run: three upserts and one deleteWhere, stored as eight SQL changes in the repository.",
        )}
      </figcaption>
    </figure>
  );
}

function Flow() {
  const L = useL();
  const steps = [
    ["read ref", L("브랜치 끝을 읽어요", "Read the branch tip")],
    ["read base commit", L("그 커밋을 읽어요", "Read that commit")],
    ["create tree", L("새 로그와 manifest로 트리를 만들어요", "Build a tree with the new logs and manifest")],
    ["create commit", L("커밋을 만들어요", "Make a commit")],
    ["update ref", L("force 없이 브랜치를 옮겨요", "Move the branch, no force")],
  ];
  return (
    <section className="block" id="how" aria-labelledby="how-title">
      <motion.div className="head" {...rise}>
        <p className="kicker">{L("동작 방식", "How it works")}</p>
        <h2 id="how-title">{L("DB 서버 대신 커밋 하나.", "One commit instead of a DB server.")}</h2>
        <p className="sub">
          {L(
            "SQL은 앱 안에서 돌아요. 바뀐 내용만 GitHub에 커밋하고, 다시 열 때는 그 기록을 차례로 다시 실행해요.",
            "SQL runs inside your app. Only the changes are committed to GitHub, and opening the database replays them in order.",
          )}
        </p>
      </motion.div>

      <div className="lanes">
        {[
          [L("내 앱", "Your app"), L("확장 프로그램, 정적 웹, 에이전트", "Extension, static site, agent"), "todos.upsert(…)"],
          ["GitDB", L("테이블·SQL·트랜잭션·인덱스", "Tables, SQL, transactions, indexes"), "INSERT INTO todos …"],
          ["GitHub", L("저장소가 데이터베이스", "The repository is the database"), "gitdb/v1/log/…json"],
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
        <p className="steps-title">{L("쓰기 한 번에 일어나는 일", "What one write does")}</p>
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
            "그사이 브랜치가 움직였으면 최신 ref에서 다시 시도해요. 덮어쓰지 않아요.",
            "If the branch moved in the meantime, it retries from the latest ref. Nothing is overwritten.",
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
          <p className="kicker">{L("시작하기", "Quick start")}</p>
          <h2 id="start-title">{L("서버가 없는 앱에서 바로.", "Straight from an app with no server.")}</h2>
          <p className="sub">
            {L(
              "브라우저용 export는 fetch와 Web Crypto만 써요. 확장 프로그램 서비스 워커에서도 돌아가요.",
              "The browser export uses only fetch and Web Crypto, so it runs in an extension service worker too.",
            )}
          </p>
          <ul className="checks">
            <li>{L("테이블마다 zod로 행 모양을 정해요", "Each table checks its rows with zod")}</li>
            <li>{L("insert, upsert, select, deleteWhere", "insert, upsert, select, deleteWhere")}</li>
            <li>{L("같은 값 조회는 인덱스로 빨라요", "Equality lookups use indexes")}</li>
            <li>{L("SQL을 직접 쓸 수도 있어요: 조인, 그룹, 집계", "Raw SQL too: joins, grouping, aggregates")}</li>
          </ul>
          <p className="warn">
            {L(
              "확장 프로그램에는 넓은 개인 토큰을 넣지 마세요. 사용자 범위 토큰이나 OAuth로 받아요.",
              "Don't ship a broad personal token in an extension. Use a user-scoped token or OAuth.",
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
        <p className="kicker">{L("저장소를 열어 보면", "Open the repository")}</p>
        <h2 id="files-title">{L("읽을 수 있게, 또는 못 읽게.", "Readable, or not at all.")}</h2>
        <p className="sub">
          {L(
            "평문으로 두면 데이터 변경도 코드처럼 diff로 검토해요. 암호화하면 GitHub에서도 내용이 안 보여요.",
            "Keep it plaintext and review data changes as diffs, like code. Encrypt it and GitHub sees only ciphertext.",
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
              "두 번째 로그에도 INSERT 한 줄이 들어 있어요. 키는 gitdb keygen으로 만들고 저장소 밖에 둬요. 브라우저는 Web Crypto로 같은 형식을 읽어요.",
              "The second log holds an INSERT too. Make the key with gitdb keygen and keep it out of the repo. Browsers read the same format with Web Crypto.",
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
    L("manifest를 읽어요", "Read the manifest"),
    L("스냅샷이 manifest와 같은 순번일 때만 써요", "Use a snapshot only if its sequence matches"),
    L("아니면 manifest에 적힌 로그만 차례로 다시 실행해요", "Otherwise replay the listed logs in order"),
    L("남은 행으로 인덱스를 다시 만들어요", "Rebuild indexes from the rows"),
  ];
  return (
    <section className="block boundary" aria-labelledby="boundary-title">
      <div className="split">
        <motion.div className="head" {...rise}>
          <p className="kicker">{L("안전하게 다시 열기", "Safe to reopen")}</p>
          <h2 id="boundary-title">{L("manifest에 없으면 없는 거예요.", "Not in the manifest, not in the database.")}</h2>
          <p className="sub">
            {L(
              "쓰다가 끊겨서 로그 파일만 남아도 데이터가 되지 않아요. 변경은 manifest가 그 파일을 가리킬 때 확정돼요.",
              "If a write dies halfway and leaves a stray log file, it never becomes data. A change counts only once the manifest points to it.",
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
        <motion.div className="segments" {...rise} aria-label={L("manifest와 로그 파일", "Manifest and log files")}>
          <div className="seg-manifest">
            <span className="mono">manifest.json</span>
            <span className="seq">sequence 3</span>
          </div>
          <ul>
            {[1, 2, 3].map((n) => (
              <li key={n} className="seg on">
                                <span className="mono">{seg(n)}.json</span>
                <span className="state">{L("다시 실행", "Replayed")}</span>
              </li>
            ))}
            <li className="seg off">
                            <span className="mono">{seg(4)}.json</span>
              <span className="state">{L("무시", "Ignored")}</span>
            </li>
          </ul>
          <p className="seg-note">{L("4번은 실패한 쓰기가 남긴 파일이라 manifest에 없어요.", "Segment 4 was left by a failed write, so the manifest never lists it.")}</p>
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
        <p className="kicker">{L("벤치마크", "Benchmarks")}</p>
        <h2 id="speed-title">{L("열린 뒤엔 빠르고, 쓰기는 커밋만큼 걸려요.", "Fast once open. Writes take as long as a commit.")}</h2>
        <p className="sub">
          {L(
            "읽기는 앱 안에서 끝나서 몇 ms면 돼요. GitHub에 쓰고 다시 읽을 땐 API 왕복과 커밋 시간이 그대로 들어가요.",
            "Reads run inside your app in a few milliseconds. Writing to and reading back from GitHub includes the API round trip and commit time.",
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
            `${bench.date} 측정 · ${bench.machine} · 로그 눈금 · 자세한 표는 `,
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
    L("앱이나 프로젝트마다 DB 저장소 하나", "One database repo per app or project"),
    L("확장 프로그램, 정적 웹, 데모, 에이전트, 작은 도구", "Extensions, static apps, demos, agents, small tools"),
    L("가끔 쓰는 설정, 할 일, 기록 같은 데이터", "Low-frequency data: settings, todos, records"),
    L("변경 이력이 Git 기록으로 남아야 할 때", "When history should simply be Git history"),
  ];
  const bad = [
    L("초당 많이 쓰는 서비스 (hot OLTP)", "High-throughput OLTP"),
    L("여러 곳에서 동시에 빠르게 쓰는 일", "Low-latency, many writers at once"),
    L("큰 분석 쿼리", "Large analytics"),
    L("비밀 관리, 토큰에 닿으면 안 되는 데이터", "Secrets, or data a client token must never reach"),
  ];
  return (
    <section className="block" aria-labelledby="fit-title">
      <motion.div className="head" {...rise}>
        <p className="kicker">{L("어디에 쓰나요", "Where it fits")}</p>
        <h2 id="fit-title">{L("작은 앱의 데이터를 위해 만들었어요.", "Made for small apps' data.")}</h2>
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
            {L("다른 DB를 쓰세요", "Use another database")}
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
        <h2 id="end-title">{L("저장소 하나 만들고 시작해요.", "Make a repo. That's the setup.")}</h2>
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

