import { motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";

import { ease, motionPresets } from "@axolotl/kit";

import { bench, calls, DOCS, encBlob, encManifest, GITHUB, INSTALL, log, logJson, manifestJson, NPM, quickCli, quickCliEn, quickEnc, quickPlain, seg, type Mode } from "./data";
import { GitdbLayout } from "./Layout";
import { CopyButton, useL } from "./parts";

const { rise, item } = motionPresets;

const ORDER = ["top", "files", "how", "start", "speed", "fit", "reopen", "root"];

function useHead() {
  const [on, setOn] = useState("top");
  useEffect(() => {
    const seen = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting ? e.boundingClientRect.top : Infinity);
        const visible = ORDER.filter((id) => (seen.get(id) ?? Infinity) !== Infinity);
        if (visible.length) setOn(visible[0]!);
      },
      { rootMargin: "-80px 0px -55% 0px" },
    );
    for (const id of ORDER) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, []);
  return on;
}

export function GitdbHome() {
  const on = useHead();
  return (
    <GitdbLayout>
      <Hero on={on} />
      <Files on={on} />
      <Flow on={on} />
      <Start on={on} />
      <Speed on={on} />
      <Fit on={on} />
      <Reopen on={on} />
      <Root on={on} />
    </GitdbLayout>
  );
}

type Line = [kind: "add" | "del" | "hunk" | "ctx", text: string];

function Diff({ file, sub, lines, wrap }: { file: string; sub?: string; lines: Line[]; wrap?: boolean }) {
  const sign = { add: "+", del: "-", hunk: "", ctx: " " };
  return (
    <div className="diff">
      <p className="d-file">diff --git a/{file} b/{file}</p>
      {sub && <p className="d-sub">{sub}</p>}
      <pre className={wrap ? "d-lines wrap" : "d-lines"}>
        {lines.map(([k, t], i) => (
          <span key={i} className={`l-${k}`}>
            {sign[k]}
            {t}
          </span>
        ))}
      </pre>
    </div>
  );
}

const added = (src: string): Line[] => src.split("\n").map((t) => ["add", t]);

function Commit({
  id,
  hash,
  date,
  on,
  root,
  title,
  big,
  children,
}: {
  id: string;
  hash: string;
  date: string;
  on: string;
  root?: boolean;
  title: ReactNode;
  big?: boolean;
  children: ReactNode;
}) {
  const active = on === id;
  const cls = ["commit", active ? "on" : "", root ? "root" : ""].filter(Boolean).join(" ");
  const Heading = big ? "h1" : "h2";
  return (
    <section className={cls} id={id} aria-labelledby={`${id}-msg`}>
      <div className="graph" aria-hidden="true">
        <span className="node" />
      </div>
      <div className="c-body">
        <p className="c-meta">
          <span>
            <span className="dim">commit </span>
            <span className="c-hash">{hash}</span>
          </span>
          {active && (
            <motion.span className="c-head" layoutId="gitdb-head" transition={{ duration: 0.45, ease }}>
              (<b>HEAD</b> -&gt; main)
            </motion.span>
          )}
        </p>
        <p className="c-who">
          Author: Axolotl &lt;me@3xhaust.dev&gt;
          <br />
          Date:&nbsp;&nbsp; {date}
        </p>
        <motion.div {...(big ? {} : rise)}>
          <Heading id={`${id}-msg`} className={big ? "c-msg big" : "c-msg"}>
            {title}
          </Heading>
          {children}
        </motion.div>
      </div>
    </section>
  );
}

function Install() {
  return (
    <div className="install">
      <code>
        <span className="dollar">$</span>
        {INSTALL}
      </code>
      <CopyButton text={INSTALL} />
    </div>
  );
}

function Hero({ on }: { on: string }) {
  const L = useL();
  const lines: Line[] = [];
  log.forEach((row, i) => {
    if (i === 0 || log[i - 1]!.call !== row.call) lines.push(["hunk", `@@ ${calls[row.call]} @@`]);
    lines.push(["add", ` ${seg(row.seq).slice(-3)}  ${row.sql}`]);
  });
  return (
    <Commit
      id="top"
      hash="cb1551d"
      date="Fri Dec 11 2026"
      on={on}
      big
      title={
        <>
          <span className="ln">{L("DB 서버,", "Skip the")}</span>
          <span className="ln">{L("이제 안 띄워도 돼요.", "database server.")}</span>
        </>
      }
    >
      <div className="c-text">
        <p>
          {L(
            "GitDB는 앱 데이터를 GitHub 저장소에 저장하는 라이브러리예요.",
            "GitDB keeps your app's tables in a GitHub repo.",
          )}
        </p>
        <p>
          {L(
            "todos.upsert()를 부르면 저장소에 커밋이 하나 생겨요.",
            "Call todos.upsert() and a commit shows up there.",
          )}
        </p>
      </div>
      <Install />
      <div className="links">
        <a href={GITHUB}>GitHub</a>
        <a href={`${DOCS}/API.md`}>{L("API 문서", "API docs")}</a>
        <a href={NPM}>npm</a>
      </div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.3, ease }}>
        <Diff
          file="gitdb/v1/log"
          sub={L(
            "# upsert 세 번과 deleteWhere 한 번을 실제로 돌렸더니 남은 SQL 8줄",
            "# a real run: three upserts and one deleteWhere left eight lines of SQL",
          )}
          lines={lines}
        />
      </motion.div>
    </Commit>
  );
}

function Files({ on }: { on: string }) {
  const L = useL();
  return (
    <Commit id="files" hash="c011702" date="Fri Dec 11 2026" on={on} title={L("바뀐 데이터도 코드처럼 diff로 봐요.", "Review data changes like code.")}>
      <div className="c-text">
        <p>{L("평문으로 두면 저장소에서 JSON 파일을 그대로 읽을 수 있어요.", "In plaintext, every change is a JSON file you can open in the repo.")}</p>
        <p>
          {L(
            "남이 보면 안 되는 데이터는 암호화해요. 그러면 GitHub에도 알아볼 수 없는 글자만 남아요.",
            "For anything private, turn on encryption and GitHub only sees noise.",
          )}
        </p>
      </div>
      <div className="split">
        <div>
          <Diff file="gitdb/v1/manifest.json" sub="new file mode 100644" lines={added(manifestJson)} />
          <Diff file="gitdb/v1/log/00000000000000000003.json" sub="new file mode 100644" lines={added(logJson)} wrap />
        </div>
        <div>
          <Diff file="gitdb/v1/manifest.enc" sub={L("# 암호화 · AES-GCM", "# encrypted · AES-GCM")} lines={[["add", encManifest]]} wrap />
          <Diff file="gitdb/v1/log/00000000000000000002.enc" sub="new file mode 100644" lines={[["add", encBlob]]} wrap />
          <p className="note">
            {L(
              "위 파일에도 INSERT 한 줄이 들어 있어요. 키는 gitdb keygen으로 만들고 저장소 밖에 둬요.",
              "That file holds one INSERT too. Make the key with gitdb keygen and keep it out of the repo.",
            )}
          </p>
        </div>
      </div>
    </Commit>
  );
}

function Flow({ on }: { on: string }) {
  const L = useL();
  const steps = [
    ["read ref", L("브랜치의 마지막 커밋을 찾아요", "Find the latest commit on the branch")],
    ["read base commit", L("그 커밋을 읽어요", "Read it")],
    ["create tree", L("바뀐 파일을 한데 묶어요", "Put the changed files together")],
    ["create commit", L("커밋을 하나 만들어요", "Make one commit")],
    ["update ref", L("브랜치를 앞으로 옮겨요. 덮어쓰지 않아요", "Move the branch forward, never force")],
  ];
  return (
    <Commit id="how" hash="2c09e93" date="Mon Jun 15 2026" on={on} title={L("저장할 때마다 커밋이 하나씩 쌓여요.", "Every save is a commit.")}>
      <div className="c-text">
        <p>{L("쿼리는 내 앱 안에서 돌아요.", "Queries run inside your app.")}</p>
        <p>
          {L(
            "바뀐 줄만 GitHub에 올리고, 다음에 열 때 그 기록을 처음부터 다시 실행해요.",
            "Only the changes go to GitHub, and the next time you open the database they play back in order.",
          )}
        </p>
      </div>
      <p className="flow">
        <b>{L("내 앱", "your app")}</b>
        <span className="soft">todos.upsert(…)</span>
        <span className="arrow">──▶</span>
        <b>GitDB</b>
        <span className="soft">INSERT INTO todos …</span>
        <span className="arrow">──▶</span>
        <b>GitHub</b>
        <span className="soft">gitdb/v1/log/…json</span>
      </p>
      <ol className="steps" aria-label={L("한 번 저장할 때 일어나는 일", "What one save does")}>
        {steps.map(([api, text], i) => (
          <motion.li key={api} {...item(i)}>
            <span className="n">{i + 1}.</span>
            <code>{api}</code>
            <span>{text}</span>
          </motion.li>
        ))}
      </ol>
      <p className="note">{L("그사이 다른 곳에서 먼저 저장했으면, 최신 커밋에서 다시 시도해요.", "If someone else saved first, it tries again from their commit.")}</p>
    </Commit>
  );
}

function Start({ on }: { on: string }) {
  const L = useL();
  const tabs = [
    { id: "plain", label: L("평문", "plaintext"), file: "src/db.ts", src: quickPlain },
    { id: "enc", label: L("암호화", "encrypted"), file: "src/db.ts", src: quickEnc },
    { id: "cli", label: "node · cli", file: "setup.sh", src: L(quickCli, quickCliEn) },
  ];
  const [tab, setTab] = useState("plain");
  const cur = tabs.find((t) => t.id === tab) ?? tabs[0]!;
  return (
    <Commit id="start" hash="9d8c76c" date="Mon Jun 15 2026" on={on} title={L("서버 없는 앱에서도 그대로 돼요.", "Works in apps with no server.")}>
      <div className="c-text">
        <p>
          {L(
            "브라우저용 코드는 fetch와 Web Crypto만 써요. 확장 프로그램 서비스 워커에서도 돌아가요.",
            "The browser build only needs fetch and Web Crypto, so it runs in an extension's service worker too.",
          )}
        </p>
      </div>
      <ul className="list">
        <li>{L("테이블마다 zod로 행 모양을 정해요", "Each table checks its rows with zod")}</li>
        <li>{L("insert, upsert, select, deleteWhere로 읽고 써요", "Read and write with insert, upsert, select, deleteWhere")}</li>
        <li>{L("done = false 같은 조회는 인덱스를 타요", "Lookups like done = false use an index")}</li>
        <li>{L("조인이나 집계가 필요하면 SQL을 직접 써도 돼요", "Write SQL yourself when you need a join or a count")}</li>
      </ul>
      <div className="tabs" role="tablist" aria-label={L("예제", "Examples")}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={t.id === tab} className={t.id === tab ? "tab on" : "tab"} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
        <CopyButton text={cur.src} />
      </div>
      <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
        <Diff file={cur.file} sub="new file mode 100644" lines={added(cur.src)} />
      </motion.div>
      <p className="note">
        {L(
          "확장 프로그램에 내 개인 토큰을 넣어 배포하면 안 돼요. 사용자가 OAuth로 자기 토큰을 주게 해요.",
          "Never ship your own token inside an extension. Let each user sign in with OAuth.",
        )}
      </p>
    </Commit>
  );
}

const fmt = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : ms >= 10 ? `${Math.round(ms)}ms` : `${ms.toFixed(2)}ms`);

function Speed({ on }: { on: string }) {
  const L = useL();
  const [where, setWhere] = useState<"plain" | "enc">("plain");
  const pair: [Mode, Mode] = where === "plain" ? ["local", "gh"] : ["localEnc", "ghEnc"];
  const max = Math.log10(20000);
  const min = Math.log10(0.3);
  const w = (ms: number) => `${Math.max(2, ((Math.log10(ms) - min) / (max - min)) * 84)}%`;
  return (
    <Commit id="speed" hash="0f091a0" date="Mon Jun 15 2026" on={on} title={L("열어 둔 뒤엔 바로 읽고, 저장은 몇 초 걸려요.", "Once open, reads are instant. Saves take seconds.")}>
      <div className="c-text">
        <p>{L("열어 둔 데이터는 앱 안에서 읽어서 몇 ms면 돼요.", "Data you already opened is read inside your app in milliseconds.")}</p>
        <p>
          {L(
            "GitHub에 저장하거나 GitHub에서 새로 읽을 땐 API 왕복과 커밋 시간이 그대로 들어가요.",
            "Saving to GitHub, or reading fresh from it, costs an API round trip and a commit.",
          )}
        </p>
      </div>
      <div className="bench">
        <div className="bench-top">
          <div className="tabs" role="group" aria-label={L("저장 방식", "Storage")} style={{ marginTop: 0 }}>
            <button type="button" className={where === "plain" ? "tab on" : "tab"} aria-pressed={where === "plain"} onClick={() => setWhere("plain")}>
              {L("평문", "plaintext")}
            </button>
            <button type="button" className={where === "enc" ? "tab on" : "tab"} aria-pressed={where === "enc"} onClick={() => setWhere("enc")}>
              {L("암호화", "encrypted")}
            </button>
          </div>
          <div className="legend">
            <span>
              <i className="sw-local" />
              {L(`로컬 · 행 ${bench.localRows}개`, `local · ${bench.localRows} rows`)}
            </span>
            <span>
              <i className="sw-gh" />
              {L(`실제 GitHub 저장소 · 행 ${bench.ghRows}개`, `live GitHub repo · ${bench.ghRows} rows`)}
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
            `# ${bench.date}에 쟀어요 · ${bench.machine} · 로그 눈금 · 전체 표는 `,
            `# measured ${bench.date} · ${bench.machine} · log scale · full tables in `,
          )}
          <a href={`${DOCS}/BENCHMARKS.md`}>docs/BENCHMARKS.md</a>
        </p>
      </div>
    </Commit>
  );
}

function Fit({ on }: { on: string }) {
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
    <Commit id="fit" hash="13d0ccf" date="Mon Jun 15 2026" on={on} title={L("작은 앱이라면 저장소 하나로 충분해요.", "For a small app, one repo is enough.")}>
      <div className="fit">
        <Diff file={L("잘-맞아요.md", "good-fit.md")} lines={[["hunk", L("@@ 잘 맞아요 @@", "@@ good fit @@")], ...good.map((g): Line => ["add", ` ${g}`])]} wrap />
        <Diff file={L("다른-DB가-나아요.md", "use-another-db.md")} lines={[["hunk", L("@@ 이럴 땐 다른 DB가 나아요 @@", "@@ pick another database for @@")], ...bad.map((g): Line => ["del", ` ${g}`])]} wrap />
      </div>
    </Commit>
  );
}

function Reopen({ on }: { on: string }) {
  const L = useL();
  const open = [
    L("manifest.json을 읽어요", "Read manifest.json"),
    L("스냅샷은 순번이 맞을 때만 써요", "Use a snapshot only if its number matches"),
    L("아니면 적힌 로그만 차례로 다시 실행해요", "Otherwise play back the listed logs in order"),
    L("다 읽은 행으로 인덱스를 다시 만들어요", "Rebuild the indexes from the rows"),
  ];
  return (
    <Commit id="reopen" hash="5337d4c" date="Sun Jun 14 2026" on={on} title={L("저장하다 끊겨도 데이터가 안 꼬여요.", "A cut-off save won't mess up your data.")}>
      <div className="c-text">
        <p>{L("변경은 manifest.json에 이름이 올라가야 확정돼요.", "A change counts only once manifest.json lists it.")}</p>
        <p>{L("중간에 끊겨서 남은 파일은 열 때 그냥 건너뛰어요.", "Files left behind by a cut-off save are skipped when you open the database.")}</p>
      </div>
      <pre className="tree" aria-label={L("manifest.json과 로그 파일", "manifest.json and log files")}>
        <span>
          manifest.json <span className="dim">sequence 3</span>
        </span>
        {"\n"}
        {[1, 2, 3].map((n) => (
          <span key={n}>
            <span className="dim">├── </span>
            <span className="f">{seg(n)}.json</span>
            {"   "}
            <span className="ok">✓ {L("읽어요", "read")}</span>
            {"\n"}
          </span>
        ))}
        <span className="skip-row">
          <span>└── </span>
          <span className="f">{seg(4)}.json</span>
          {"   "}✗ {L("건너뛰어요", "skipped")}
        </span>
      </pre>
      <p className="note">{L("4번은 끊긴 저장이 남긴 파일이라 manifest.json에 없어요.", "File 4 was left by a cut-off save, so manifest.json never lists it.")}</p>
      <ol className="steps" aria-label={L("다시 열 때", "When you reopen")}>
        {open.map((s, i) => (
          <motion.li key={i} {...item(i)} style={{ gridTemplateColumns: "34px minmax(0, 1fr)" }}>
            <span className="n">{i + 1}.</span>
            <span>{s}</span>
          </motion.li>
        ))}
      </ol>
    </Commit>
  );
}

function Root({ on }: { on: string }) {
  const L = useL();
  return (
    <Commit id="root" hash="0496628" date="Mon Jun 8 2026" on={on} root title={L("저장소 하나 만들면 준비 끝이에요.", "Make a repo. That's the setup.")}>
      <Install />
      <div className="links">
        <a href={GITHUB}>{L("GitHub에서 보기", "View on GitHub")}</a>
        <a href={NPM}>npm</a>
        <a href={`${DOCS}/ARCHITECTURE.md`}>{L("설계 문서", "Architecture")}</a>
      </div>
      <p className="note">{L("MIT 라이선스 · 브라우저와 Node 20.19 이상", "MIT license · browsers and Node 20.19+")}</p>
    </Commit>
  );
}
