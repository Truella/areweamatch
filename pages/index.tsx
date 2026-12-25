import { Templates } from "../components/Templates";
import { templates, item } from "../lib/templates";
import { modes, Mode, modeInfo, outcome } from "../lib/modes";
import { Leaderboard } from "../components/Leaderboard";
import { ResponseCard, ContactFields } from "../components/ResponseCard";
import { Dropdown, ThemedMain } from "../components/Dropdown";
import { AgeCheck, ProfileEditor, ProfileView } from "../components/Profile";
import {
  Answer,
  scale,
  toggleChoice,
  themes,
  slugPattern,
} from "../lib/formats";
import { QR, quizPath, ResultCard } from "../components/Sharing";
import { query } from "../lib/db";
import Head from "next/head";
import { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import { Landing } from "../components/Landing";
const handoffKey = "quiz-sign-in-draft";
function readHandoff() {
  try {
    const saved = JSON.parse(localStorage.getItem(handoffKey) || "null");
    if (!saved) return null;
    const d = saved.draft;
    if (
      saved.until > Date.now() &&
      !d.id &&
      Object.hasOwn(modes, d.mode) &&
      Array.isArray(d.items) &&
      d.items.length <= 50 &&
      d.items.every(
        (q: any) =>
          typeof q.prompt === "string" &&
          Array.isArray(q.options) &&
          q.options.every((o: any) => typeof o === "string"),
      )
    )
      return d;
    localStorage.removeItem(handoffKey);
  } catch {
    return null;
  }
  return null;
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const auth = url && key ? createClient(url, key) : null;
const fresh = (mode: Mode = "dating") => ({
  mode,
  theme: modes[mode].theme,
  title: modes[mode].title,
  description: "",
  threshold: 70,
  items: modes[mode].bank.map(item),
});
export async function getServerSideProps({ params, query: qs }: any) {
  const slug = params?.slug;
  if (slug && !slugPattern.test(slug)) return { notFound: true };
  let preview = null;
  const id =
    typeof qs.q === "string" &&
    /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(qs.q)
      ? qs.q
      : null;
  if (slug || id) {
    try {
      preview = await query("preview", slug ? { slug } : { id });
    } catch {
      if (slug)
        return { props: { unavailable: true, preview: null, demo: false } };
    }
    if (slug && !preview) return { notFound: true };
  }
  return {
    props: {
      preview,
      demo:
        process.env.NODE_ENV === "development" &&
        process.env.LOCAL_DEMO === "1" &&
        !process.env.SUPABASE_SECRET_KEY,
      alertsEnabled: Boolean(
        process.env.RESEND_API_KEY && process.env.MATCH_FROM,
      ),
    },
  };
}
export default function Home({
  demo,
  preview,
  alertsEnabled,
  unavailable,
}: any) {
  const [screen, set] = useState("loading"),
    [error, err] = useState(""),
    [busy, lock] = useState(false),
    [data, store] = useState<any>({ quizzes: [], responses: [] }),
    [draft, setDraft] = useState<any>(fresh),
    [guest, load] = useState<any>({}),
    [answers, choose] = useState<Answer[]>([]),
    [index, step] = useState(0),
    [nickname, name] = useState(""),
    [result, reveal] = useState<any>({}),
    [filter, filterBy] = useState("All"),
    [selected, pick] = useState(""),
    [order, sort] = useState("Newest"),
    [notice, notify] = useState(""),
    [accountScope, scope] = useState(""),
    [guestConsent, consent] = useState(false),
    [ageConfirmed, confirmAge] = useState(false);
  const [pending, label] = useState(""),
    [stale, refreshFailed] = useState(false);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => notify(""), 5000);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  const [handoff, setHandoff] = useState(false);
  const started = useRef(false);
  const go = (s: string) => {
    set(s);
    err("");
    notify("");
    window.scrollTo(0, 0);
  };
  const invite = () =>
    preview?.id || new URLSearchParams(location.search).get("q");
  async function call(op: string, payload: any = {}, background = false) {
    const messages: Record<string, string> = {
      open: "Opening invitation…",
      dashboard: location.pathname.startsWith("/profile")
        ? "Loading your profile…"
        : "Loading your dashboard…",
      answer: "Calculating your score…",
      save: "Saving quiz…",
      profile: "Saving profile…",
      contact: "Sharing contact…",
      withdraw: "Removing your response…",
      toggle: "Updating availability…",
      delete: "Deleting quiz…",
      removeResponse: "Deleting response…",
      report: "Sending report…",
    };
    if (!background) label(messages[op] || "Please wait…");
    const token = demo
      ? localStorage.creator
      : (await auth?.auth.getSession())?.data.session?.access_token;
    const r = await fetch("/api/social", {
      signal: AbortSignal.timeout(20000),
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + (token || ""),
      },
      body: JSON.stringify({ ...payload, op }),
    });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d) {
      const action: Record<string, string> = {
        dashboard: "load your dashboard",
        answer: "confirm your response",
        save: "confirm your quiz was saved",
        contact: "confirm your contact was shared",
        open: "open this invitation",
      };
      const messages: Record<number, string> = {
        401: "Your session expired. Sign in again to continue.",
        403:
          op === "contact"
            ? "Contact sharing is only available once per match."
            : "You don’t have permission to make this change.",
        404: "This quiz is paused or no longer available. Ask the creator for an active link.",
        409: "This quiz changed or you already submitted a response. Reload to check.",
        422: d?.error,
        429: "Too many requests. Wait a minute before trying again.",
        400:
          op === "open"
            ? "This invitation looks incomplete. Ask for the full link."
            : d?.error,
      };
      throw Object.assign(
        Error(
          messages[r.status] ||
            "We couldn’t " +
              (action[op] || "complete that action") +
              ". Please try again shortly.",
        ),
        { status: r.status },
      );
    }
    return d;
  }
  async function run(fn: () => Promise<any>) {
    if (busy) return;
    lock(true);
    notify("");
    label(
      screen === "login"
        ? "Signing in…"
        : screen === "profile"
          ? "Saving profile…"
          : "Please wait…",
    );
    err("");
    try {
      await fn();
    } catch (e: any) {
      if (e.name === "AbortError") return;
      err(
        e.name === "TimeoutError"
          ? "The request took too long. Check your connection and try again."
          : e instanceof TypeError
            ? "We couldn’t connect. Check your internet connection and try again."
            : e.message,
      );
      if (e.status === 401) {
        store({ quizzes: [], responses: [] });
        set("login");
      } else if (screen === "loading") set("failed");
    } finally {
      lock(false);
    }
  }
  async function dashboard(resume = false) {
    const d = await call("dashboard");
    refreshFailed(false);
    store(d);
    if (!d.profile) {
      const uid = demo
        ? localStorage.creator
        : (await auth?.auth.getSession())?.data.session?.user.id;
      scope("creator:" + uid);
      return go("profile");
    }
    if (location.pathname === "/profile/edit") return go("profile");
    if (location.pathname === "/profile") return go("account");
    const pendingDraft = resume && readHandoff();
    if (pendingDraft) {
      localStorage.removeItem(handoffKey);
      setHandoff(false);
      edit(pendingDraft);
      go("builder");
      notify("Your quiz is ready to review. Save it privately or publish it.");
      return true;
    }
    go("dashboard");
  }
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (unavailable) {
      err("This invitation couldn’t load. Try again shortly.");
      set("failed");
      return;
    }
    run(async () => {
      const pendingDraft =
        !invite() && location.pathname === "/" && readHandoff();
      if (pendingDraft) {
        edit(pendingDraft);
        setHandoff(true);
      }
      if (!invite() && /(?:#|&)error=/.test(location.hash)) {
        history.replaceState(null, "", location.pathname);
        go("login");
        err(
          "Sign-in didn’t finish. Try Google again or request a fresh email link.",
        );
        return;
      }
      if (invite()) {
        const id = invite(),
          saved = localStorage.getItem("receipt:" + id);
        if (saved) {
          reveal(JSON.parse(saved));
          return go("result");
        }
        load(await call("open", { id }));
        return go("invite");
      }
      if (
        demo
          ? localStorage.creator
          : (await auth?.auth.getSession())?.data.session
      )
        return dashboard(true);
      if (pendingDraft) return go("builder");
      go(location.pathname.startsWith("/profile") ? "login" : "home");
    });
  }, []);
  useEffect(() => {
    if (screen !== "dashboard" || busy) return;
    let live = true;
    const t = setInterval(async () => {
      try {
        const d = await call("dashboard", {}, true);
        if (live) {
          refreshFailed(false);
          if (d.responses.length > data.responses.length)
            notify("New response from " + d.responses[0].nickname);
          store(d);
        }
      } catch {
        if (live) refreshFailed(true);
      }
    }, 15000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [screen, busy, data.responses.length]);
  const form =
    (fn: (f: FormData) => Promise<any>) =>
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const f = new FormData(
        e.currentTarget,
        (e.nativeEvent as SubmitEvent).submitter,
      );
      run(() => fn(f));
    };
  const action = (op: string, id: string) =>
    run(async () => {
      await call(op, { id });
      if (op === "delete") pick("");
      await dashboard();
    });
  const start = () =>
    run(async () => {
      if (demo) {
        localStorage.creator ||= crypto.randomUUID();
        return dashboard(true);
      }
      go("login");
    });
  function continueToSave() {
    try {
      localStorage.setItem(
        handoffKey,
        JSON.stringify({ draft, until: Date.now() + 3600000 }),
      );
    } catch {
      err("Allow browser storage to keep your quiz through sign-in.");
      return;
    }
    setHandoff(true);
    start();
  }
  const { quizzes, responses, profile } = data;
  const selectedQuiz =
    quizzes.length > 1 && quizzes.find((q: any) => q.id === selected);
  const activeQuiz = selectedQuiz?.id;
  const rows = responses.filter(
      (r: any) => !activeQuiz || activeQuiz === r.quiz,
    ),
    matches = rows.filter((r: any) => r.matched).length;
  const visible = rows
    .filter(
      (r: any) =>
        filter === "All" ||
        (filter === "With contact"
          ? r.contact
          : r.matched === (filter === "Matched")),
    )
    .sort((a: any, b: any) => (order === "Newest" ? 0 : b.score - a.score));
  const [collapsed, setCollapsed] = useState<Set<object>>(new Set());
  function edit(next: any) {
    setDraft(next);
    if (collapsed.size)
      setCollapsed(new Set(next.items.filter((q: object) => collapsed.has(q))));
  }
  function toggleQuestion(question: object) {
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (!next.delete(question)) next.add(question);
      return next;
    });
  }
  const change = (i: number, attrs: any) =>
    edit({
      ...draft,
      items: draft.items.map((x: any, j: number) =>
        j === i ? { ...x, ...attrs } : x,
      ),
    });
  const [boardId, showBoard] = useState("");
  const [ranked, rank] = useState(false);
  const bank = templates[(draft.mode || "dating") as Mode]
    .flatMap((t) => t.items)
    .filter(
      (q, i, all) =>
        all.findIndex((x) => x.prompt === q.prompt) === i &&
        !draft.items.some((x: any) => x.prompt === q.prompt),
    );
  const challenge = draft.mode === "bestie";
  const guestChallenge = guest.mode === "bestie";
  const current = guest.items?.[index];
  const picks = Array.isArray(answers[index])
    ? (answers[index] as number[])
    : [];
  const submitChoice = (answer: Answer) =>
    run(async () => {
      const list = answers.slice(0, index);
      list.push(answer);
      choose(list);
      if (list.length < guest.items.length) return step(index + 1);
      const subKey = "submission:" + invite();
      const submission = localStorage.getItem(subKey) || crypto.randomUUID();
      localStorage.setItem(subKey, submission);
      const d = await call("answer", {
        submission,
        ranked,
        id: invite(),
        nickname,
        revision: guest.revision,
        answers: list,
        adult: ageConfirmed,
        consent: guestConsent,
      });
      d.mode = guest.mode;
      d.revision = guest.revision;
      d.leaderboard = guest.leaderboard;
      d.theme = guest.theme;
      d.title = guest.title;
      d.name = guest.name;
      d.threshold = guest.threshold;
      reveal(d);
      go("result");
      localStorage.setItem("receipt:" + invite(), JSON.stringify(d));
    });
  const menuTheme =
    (screen === "builder"
      ? draft.theme
      : screen === "result"
        ? result.theme
        : guest.theme) || "Rose";
  const face = (s: string) =>
    s?.startsWith("https://") ? <img className="face" src={s} alt="" /> : s;
  return (
    <>
      <Head>
        <title>
          {preview
            ? preview.title + " · Are We a Match?"
            : "Are We a Match? · Compatibility quizzes"}
        </title>
        <meta
          property="og:title"
          content={preview?.title || "Are We a Match?"}
        />
        <meta
          property="og:description"
          content={
            preview?.description ||
            "Make a dating quiz, compare friendship styles or challenge your besties."
          }
        />
        <meta
          property="og:image"
          content="https://areweamatch.vercel.app/preview.png"
        />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta
          name="description"
          content="Start a dating quiz, friendship quiz or bestie challenge from a template. Sign in to save and share."
        />
      </Head>
      <header>
        <a href="/" className="logo">
          <i>♥</i> Are We a Match?
        </a>
        {screen === "home" ? (
          <button onClick={start}>Creator sign in</button>
        ) : screen === "builder" && !profile ? (
          <button onClick={continueToSave}>Sign in to save</button>
        ) : profile ? (
          <nav aria-label="Creator navigation">
            <a
              href="/"
              aria-current={screen === "dashboard" ? "page" : undefined}
            >
              Dashboard
            </a>
            <a
              href="/profile"
              aria-current={
                ["account", "profile"].includes(screen) ? "page" : undefined
              }
            >
              My profile
            </a>
          </nav>
        ) : (
          <a href="/classic.html">Classic quiz</a>
        )}
      </header>
      <ThemedMain className={screen} theme={menuTheme} disabled={busy}>
        {demo && (
          <small>Local demo · This browser only · Use sample data</small>
        )}
        {screen === "failed" && (
          <article>
            <h2>{invite() ? "Can’t open quiz" : "Unable to load"}</h2>
            <p role="alert">{error}</p>
            <button className="primary" onClick={() => location.reload()}>
              Try again
            </button>{" "}
            <a href="/">Home</a>
          </article>
        )}
        {screen !== "failed" && error && (
          <div className="toast problem" role="alert">
            {error}
            {error.includes("Reload") && (
              <button onClick={() => location.reload()}>Reload</button>
            )}
            <button aria-label="Dismiss error" onClick={() => err("")}>
              ×
            </button>
          </div>
        )}
        {notice && (
          <div className="toast success" role="status">
            {notice}
          </div>
        )}
        {screen === "loading" ? (
          <div className="loadingPanel" role="status">
            <img src="/hearts.svg" alt="" />
            <span className="spinner" />
            {pending || "Getting ready…"}
          </div>
        ) : (
          busy && (
            <div className="toast" role="status">
              <span className="spinner" />
              {pending}
            </div>
          )
        )}
        <fieldset disabled={busy} aria-busy={busy}>
          {screen === "home" && (
            <Landing
              begin={(mode, index, choice) => {
                const { title, items } = templates[mode][index];
                edit({
                  ...fresh(mode),
                  title,
                  items: items.map((q, i) =>
                    i === 0 && choice !== null ? { ...q, key: choice } : q,
                  ),
                });
                go("builder");
              }}
            />
          )}
          {screen === "login" && (
            <article>
              <h2>{handoff ? "Keep your quiz" : "Creator sign in"}</h2>
              <p>
                {handoff
                  ? "Sign up or sign in to save your quiz, share it and view responses. Finish signing in within an hour using this browser to keep your edits."
                  : "Sign up or sign in to manage quizzes and see your responses."}
              </p>
              {handoff && (
                <button onClick={() => go("builder")}>← Back to editing</button>
              )}
              {auth ? (
                <>
                  <form
                    onSubmit={form(async (f) => {
                      label("Sending your sign-in link…");
                      const { error } = await auth.auth.signInWithOtp({
                        email: String(f.get("email")),
                        options: { emailRedirectTo: location.origin },
                      });
                      if (error)
                        throw Error(
                          error.status === 429
                            ? "Wait a minute before requesting another link."
                            : "We couldn’t send a link. Check your email address and try again.",
                        );
                      go("sent");
                    })}
                  >
                    <input
                      required
                      type="email"
                      autoComplete="email"
                      aria-label="Email address"
                      name="email"
                      placeholder="Email address"
                    />
                    <button className="primary">Email me a link</button>
                  </form>
                  <button
                    onClick={() =>
                      run(async () => {
                        label("Opening Google…");
                        const { error } = await auth.auth.signInWithOAuth({
                          provider: "google",
                          options: { redirectTo: location.origin },
                        });
                        if (error)
                          throw Error(
                            "Google sign-in is unavailable. Try an email link instead.",
                          );
                      })
                    }
                  >
                    Continue with Google
                  </button>
                </>
              ) : (
                <p>Creator sign-in needs Supabase configuration.</p>
              )}
            </article>
          )}
          {screen === "sent" && (
            <article>
              <h2>Check your inbox</h2>
              <p>
                Open the link in your email to finish signing in. Check your
                spam folder if it hasn’t arrived.{" "}
                {handoff &&
                  "Open the link in this browser to continue your quiz."}
              </p>
              <button onClick={() => go("login")}>
                Use another email or resend
              </button>
            </article>
          )}
          {screen === "profile" && (
            <ProfileEditor
              profile={profile}
              scope={accountScope}
              demo={demo}
              alertsEnabled={alertsEnabled}
              save={(f, avatar) =>
                run(async () => {
                  let value = avatar;
                  const file = f.get("image") as File;
                  if (!demo && auth && file?.size) {
                    const uid = (await auth.auth.getUser()).data.user!.id;
                    const bucket = auth.storage.from("avatars"),
                      path = uid + "/" + crypto.randomUUID();
                    const { error } = await bucket.upload(path, file);
                    if (error)
                      throw Error(
                        "Upload failed. Choose a JPEG, PNG or WebP under 2 MB, or use an emoji.",
                      );
                    value = bucket.getPublicUrl(path).data.publicUrl;
                  }
                  await call("profile", {
                    name: f.get("name"),
                    handle: f.get("handle"),
                    alerts: alertsEnabled
                      ? f.has("alerts")
                      : Boolean(profile?.alerts),
                    bio: f.get("bio"),
                    photo: value,
                    adult: f.has("adult"),
                  });

                  if (profile) {
                    location.replace("/profile");
                    return;
                  }
                  sessionStorage.removeItem("age-confirmed:" + accountScope);
                  if (location.pathname !== "/") {
                    location.replace("/");
                    return;
                  }
                  if (await dashboard(true)) return;
                  notify(
                    "Profile saved. You’re ready to create your first quiz.",
                  );
                })
              }
            />
          )}
          {screen === "account" && (
            <ProfileView
              profile={profile}
              demo={demo}
              signOut={() =>
                run(async () => {
                  if (demo) {
                    if (
                      !confirm(
                        "Resetting access disconnects this browser from your demo quizzes. Continue?",
                      )
                    )
                      return;
                    delete localStorage.creator;
                  } else {
                    const result = await auth?.auth.signOut();
                    if (result?.error)
                      throw Error("Sign out failed. Try again.");
                  }
                  location.replace("/");
                })
              }
            />
          )}
          {screen === "dashboard" && (
            <>
              <div className="bar workspaceTitle">
                <div>
                  <small>Dashboard</small>
                  <h2>My quizzes</h2>
                </div>
                <button
                  className="primary"
                  onClick={() => {
                    edit(fresh());
                    go("builder");
                  }}
                >
                  + New quiz
                </button>
              </div>
              {!quizzes.length && (
                <section className="welcome">
                  <img src="/hearts.svg" alt="" />
                  <div>
                    <h3>Make your first quiz</h3>
                    <p>
                      Choose a template, mix questions or write your own.
                      Publish your quiz to get a link you can share.
                    </p>
                  </div>
                </section>
              )}
              {quizzes.length > 0 && (
                <div className="overview">
                  <span>
                    <b>{quizzes.filter((q: any) => q.active).length}</b> Live
                    quizzes
                  </span>
                  <a
                    href="#responses"
                    onClick={() => {
                      pick("");
                      filterBy("All");
                    }}
                  >
                    <b>{responses.length}</b> Responses ↓
                  </a>
                  <a
                    href="#responses"
                    onClick={() => {
                      pick("");
                      filterBy("Matched");
                    }}
                  >
                    <b>{responses.filter((r: any) => r.matched).length}</b>{" "}
                    Matched ↓
                  </a>
                </div>
              )}
              <div className="cards">
                {quizzes.map((q: any) => (
                  <article key={q.id} className="quizCard">
                    <div className="bar">
                      <small className={q.active ? "live" : "paused"}>
                        {q.active ? "Live" : "Paused"}
                      </small>
                      <span>
                        {modeInfo(q.spec.mode).label} · {q.spec.items.length}{" "}
                        questions · {q.spec.threshold}%
                      </span>
                    </div>
                    <h3>{q.spec.title}</h3>
                    <div className="bar metrics">
                      <span>{q.views} opens</span>
                      <button
                        onClick={() => {
                          pick(q.id);
                          filterBy("All");
                          document
                            .getElementById("responses")
                            ?.scrollIntoView();
                        }}
                      >
                        {responses.filter((r: any) => r.quiz === q.id).length}{" "}
                        responses ↓
                      </button>
                    </div>
                    {q.active ? (
                      <>
                        <input
                          id={q.id}
                          readOnly
                          aria-label="Share link"
                          value={location.origin + quizPath(q.id, q.spec.slug)}
                          onClick={(e) => e.currentTarget.select()}
                        />
                        <button
                          className="primary"
                          onClick={() =>
                            run(async () => {
                              const field = document.getElementById(
                                q.id,
                              ) as HTMLInputElement;
                              try {
                                await navigator.clipboard.writeText(
                                  field.value,
                                );
                                notify("Quiz link copied");
                              } catch {
                                setTimeout(() => {
                                  field.focus();
                                  field.select();
                                }, 0);
                                throw Error(
                                  "Copy manually using the selected link.",
                                );
                              }
                            })
                          }
                        >
                          Copy link
                        </button>
                        <QR
                          key={q.spec.slug || q.id}
                          url={location.origin + quizPath(q.id, q.spec.slug)}
                        />
                        {typeof navigator.share === "function" && (
                          <button
                            onClick={() =>
                              run(async () => {
                                label("Opening share options…");
                                await navigator.share({
                                  title: q.spec.title,
                                  text:
                                    (q.spec.mode === "bestie"
                                      ? "Think you know me? Try my challenge — "
                                      : q.spec.mode === "friendship"
                                        ? "Let’s see how we click as friends — "
                                        : "Take my quiz — ") + q.spec.title,
                                  url:
                                    location.origin +
                                    quizPath(q.id, q.spec.slug),
                                });
                              })
                            }
                          >
                            Share
                          </button>
                        )}
                      </>
                    ) : (
                      <p>Only you can see this quiz until you publish it.</p>
                    )}
                    {q.active && q.spec.board && (
                      <>
                        <button
                          aria-expanded={boardId === q.id}
                          onClick={() =>
                            showBoard(boardId === q.id ? "" : q.id)
                          }
                        >
                          {boardId === q.id
                            ? "Hide leaderboard"
                            : "View leaderboard"}
                        </button>
                        {boardId === q.id && (
                          <Leaderboard id={q.id} revision={q.revision} />
                        )}
                      </>
                    )}
                    <div className="tools">
                      <button
                        onClick={() => {
                          edit({
                            ...q.spec,
                            mode: q.spec.mode || "dating",
                            leaderboard: !!q.spec.board,
                            id: q.id,
                          });
                          go("builder");
                        }}
                      >
                        Edit
                      </button>
                      <button onClick={() => action("toggle", q.id)}>
                        {q.active ? "Pause" : "Publish"}
                      </button>
                      <button
                        onClick={() =>
                          confirm("Delete this quiz and all responses?") &&
                          action("delete", q.id)
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              <div className="bar" id="responses">
                <h3>
                  Responses{activeQuiz && " · " + selectedQuiz.spec.title}
                </h3>
                <button
                  onClick={() =>
                    run(async () => {
                      store(await call("dashboard"));
                      refreshFailed(false);
                      notify("Responses updated");
                    })
                  }
                >
                  Refresh
                </button>
                {activeQuiz && (
                  <button onClick={() => pick("")}>Show all responses</button>
                )}
              </div>
              <p className="sync">
                {stale
                  ? "Refresh failed. Showing the last saved counts. We’ll retry automatically."
                  : "Updates every 15 seconds · Counts include repeat submissions"}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {[
                  rows.length,
                  matches,
                  rows.length - matches,
                  rows.length
                    ? Math.round((matches * 100) / rows.length) + "%"
                    : "—",
                  rows.filter((r: any) => r.contact).length,
                ].map((v, i) => (
                  <div className="stat" key={i}>
                    <strong>{v}</strong>
                    {
                      [
                        "Total",
                        "Matched",
                        "Didn’t match",
                        "Match rate",
                        "Contacts",
                      ][i]
                    }
                  </div>
                ))}
              </div>
              <div className="filters">
                <Dropdown
                  label="Status"
                  value={filter}
                  onChange={filterBy}
                  options={["All", "Matched", "Didn’t match", "With contact"]}
                />
                <Dropdown
                  label="Sort"
                  value={order}
                  onChange={sort}
                  options={["Newest", "Highest score"]}
                />
              </div>
              {!visible.length && (
                <div className="empty">
                  {rows.length
                    ? "No responses fit this filter."
                    : quizzes.length
                      ? "No responses yet. Share a live quiz link to start collecting answers."
                      : "Your first responses will appear here."}
                </div>
              )}
              {visible.map((r: any) => (
                <ResponseCard
                  key={r.id}
                  response={r}
                  remove={() => action("removeResponse", r.id)}
                />
              ))}
            </>
          )}
          {screen === "builder" && (
            <form
              onSubmit={form(async (fields) => {
                if (!profile) return continueToSave();
                const privateSave = fields.get("intent") === "private";
                const invalid = draft.items.findIndex(
                  (q: any) =>
                    (q.kind === "multi" && !q.key.length) ||
                    new Set(q.options.map((x: string) => x.trim())).size !==
                      q.options.length ||
                    !q.prompt.trim() ||
                    q.options.some((x: string) => !x.trim()),
                );
                if (invalid >= 0) {
                  if (collapsed.has(draft.items[invalid]))
                    toggleQuestion(draft.items[invalid]);
                  requestAnimationFrame(() =>
                    document
                      .getElementById("item" + invalid)
                      ?.scrollIntoView({ block: "center" }),
                  );
                  throw Error(
                    "Question " +
                      (invalid + 1) +
                      " needs a prompt, distinct answers and at least one preference.",
                  );
                }
                await call("save", { ...draft, privateSave });
                try {
                  await dashboard();
                  notify(
                    privateSave
                      ? "Saved privately. Publish from your dashboard when you’re ready."
                      : draft.id
                        ? "Quiz updated"
                        : "Quiz published. Copy the link to invite people.",
                  );
                } catch {
                  go("dashboard");
                  refreshFailed(true);
                  err("Quiz saved. Refresh your dashboard to see the changes.");
                }
              })}
            >
              <h2>{draft.id ? "Edit quiz" : "Make it yours"}</h2>
              {!profile && (
                <div className="boardSetting">
                  Edit without an account. Sign up or sign in to save your quiz,
                  publish a link and see responses.
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          confirm(
                            "Discard this quiz and return to the templates?",
                          )
                        ) {
                          localStorage.removeItem(handoffKey);
                          setHandoff(false);
                          go("home");
                        }
                      }}
                    >
                      Back to templates
                    </button>
                  </div>
                </div>
              )}
              {!draft.id ? (
                <div className="modePicker" role="group" aria-label="Quiz type">
                  {(Object.keys(modes) as Mode[]).map((mode) => (
                    <button
                      type="button"
                      key={mode}
                      aria-pressed={mode === draft.mode}
                      onClick={() => {
                        if (mode === draft.mode) return;
                        if (
                          JSON.stringify(draft) !==
                            JSON.stringify(fresh(draft.mode)) &&
                          !confirm(
                            "Switching quiz type replaces this draft. Continue?",
                          )
                        )
                          return;
                        edit(fresh(mode));
                      }}
                    >
                      <b>{modes[mode].label}</b>
                      <span>{modes[mode].intro}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <small>{modeInfo(draft.mode).label}</small>
              )}
              {challenge && (
                <div className="boardSetting">
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={!!draft.leaderboard}
                      onChange={(e) =>
                        edit({ ...draft, leaderboard: e.target.checked })
                      }
                    />
                    Show a top 10 leaderboard
                  </label>
                  <p className="hint">
                    Anyone with the link can see opted-in nicknames and scores.
                    Saving changes starts a fresh leaderboard. Earlier responses
                    stay in your dashboard.
                  </p>
                </div>
              )}
              {!draft.id && (
                <Templates key={draft.mode} draft={draft} edit={edit} />
              )}
              <label>
                Quiz title
                <input
                  required
                  maxLength={80}
                  value={draft.title}
                  onChange={(e) => edit({ ...draft, title: e.target.value })}
                />
              </label>
              <label>
                Description
                <input
                  maxLength={300}
                  value={draft.description}
                  onChange={(e) =>
                    edit({ ...draft, description: e.target.value })
                  }
                />
              </label>
              <label>
                {challenge ? "Target score (%)" : "Minimum match (%)"}
                <input
                  type="number"
                  required
                  min={1}
                  max={100}
                  value={draft.threshold || ""}
                  onChange={(e) =>
                    edit({ ...draft, threshold: +e.target.value })
                  }
                />
              </label>
              <details>
                <summary>Sharing and colors</summary>
                <label>
                  Custom link (optional)
                  <input
                    value={draft.slug || ""}
                    onChange={(e) =>
                      edit({ ...draft, slug: e.target.value.toLowerCase() })
                    }
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="e.g. sam-weekend"
                    pattern="[a-z0-9][a-z0-9\-]{2,39}"
                    maxLength={40}
                  />
                </label>
                <p className="hint">
                  /q/{draft.slug || "your-quiz"} · Use 3–40 lowercase letters,
                  numbers or hyphens. Changing a custom link releases the old
                  address.
                </p>
                {profile?.handle ? (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={!!draft.listed}
                      onChange={(e) =>
                        edit({ ...draft, listed: e.target.checked })
                      }
                    />
                    List on my public profile
                  </label>
                ) : (
                  <p>
                    Set a handle in My profile → Edit profile to list quizzes
                    publicly.
                  </p>
                )}
                <label>
                  Color{" "}
                  <Dropdown
                    label="Color"
                    swatches
                    value={draft.theme || "Rose"}
                    options={themes}
                    onChange={(theme) => edit({ ...draft, theme })}
                  />
                </label>
              </details>
              <p>
                {challenge
                  ? "Pick the correct answers about yourself. Friends must guess each question exactly."
                  : "Mark your preferred answers for each question."}{" "}
                Higher weights count more toward the score.
              </p>
              <button
                type="button"
                onClick={() =>
                  confirm("Clear all questions from this draft?") &&
                  edit({ ...draft, items: [] })
                }
              >
                Clear questions
              </button>
              {draft.items.map((q: any, i: number) => (
                <article className="questionCard" key={i} id={"item" + i}>
                  <button
                    type="button"
                    className="questionToggle"
                    aria-expanded={!collapsed.has(q)}
                    onClick={() => toggleQuestion(q)}
                  >
                    <span>Question {i + 1}</span>
                    {collapsed.has(q) && (
                      <strong>{q.prompt.trim() || "Untitled question"}</strong>
                    )}
                  </button>
                  {!collapsed.has(q) && (
                    <>
                      <label>
                        <input
                          aria-label={"Question " + (i + 1)}
                          required
                          maxLength={200}
                          value={q.prompt}
                          onChange={(e) =>
                            change(i, { prompt: e.target.value })
                          }
                        />
                      </label>
                      <Dropdown
                        label={"Format for question " + (i + 1)}
                        value={q.kind || "single"}
                        onChange={(value) => {
                          const kind = value;
                          change(i, {
                            kind,
                            key:
                              kind === "multi" ? [0] : kind === "scale" ? 2 : 0,
                            options:
                              kind === "scale"
                                ? scale
                                : q.kind === "scale"
                                  ? ["", "", ""]
                                  : q.options,
                          });
                        }}
                        options={[
                          { value: "single", text: "Single choice" },
                          { value: "multi", text: "Checkboxes" },
                          { value: "scale", text: "Scale · 1 to 5" },
                        ]}
                      />
                      {q.kind === "multi" && (
                        <p className="hint">
                          {challenge
                            ? "Tick all correct answers. Friends need the exact set."
                            : "Tick all your preferences. Shared picks earn partial credit."}
                        </p>
                      )}
                      {q.kind === "scale" ? (
                        <>
                          <p className="hint">
                            Choose your number. 1 is low and 5 is high.{" "}
                            {challenge
                              ? "Only this number earns points."
                              : "Closer answers earn more."}
                          </p>
                          <div className="scale">
                            {scale.map((n, j) => (
                              <button
                                type="button"
                                key={n}
                                aria-pressed={q.key === j}
                                onClick={() => change(i, { key: j })}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                        </>
                      ) : (
                        q.options.map((o: string, j: number) => (
                          <div className="check" key={j}>
                            <input
                              aria-label={"Prefer option " + (j + 1)}
                              type={q.kind === "multi" ? "checkbox" : "radio"}
                              name={"key" + i}
                              checked={
                                q.kind === "multi"
                                  ? q.key.includes(j)
                                  : q.key === j
                              }
                              onChange={() =>
                                change(i, {
                                  key:
                                    q.kind === "multi"
                                      ? toggleChoice(q.key, j)
                                      : j,
                                })
                              }
                            />
                            <input
                              aria-label={"Option " + (j + 1)}
                              required
                              maxLength={120}
                              value={o}
                              onChange={(e) =>
                                change(i, {
                                  options: q.options.map(
                                    (v: string, k: number) =>
                                      k === j ? e.target.value : v,
                                  ),
                                })
                              }
                            />
                          </div>
                        ))
                      )}
                      Weight{" "}
                      <Dropdown
                        label={"Weight for question " + (i + 1)}
                        value={String(q.weight)}
                        options={["1", "2", "3"]}
                        onChange={(value) => change(i, { weight: +value })}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          edit({
                            ...draft,
                            items: draft.items.filter(
                              (_: any, j: number) => i !== j,
                            ),
                          })
                        }
                      >
                        Remove
                      </button>
                    </>
                  )}
                </article>
              ))}
              {draft.items.length < 50 && (
                <>
                  {bank.length > 0 && (
                    <Dropdown
                      label="Question bank"
                      wide
                      placeholder="Add from question bank"
                      value=""
                      options={bank.map(({ prompt: text }, i) => ({
                        text,
                        value: String(i),
                      }))}
                      onChange={(v) =>
                        edit({
                          ...draft,
                          items: [...draft.items, bank[+v]],
                        })
                      }
                    />
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      edit({
                        ...draft,
                        items: [...draft.items, item(["", "", "", ""])],
                      })
                    }
                  >
                    + Custom question
                  </button>
                </>
              )}
              <div className="publish bar">
                <b>{draft.items.length} / 50 questions</b>
                {profile ? (
                  <>
                    {!draft.id && (
                      <button
                        name="intent"
                        value="private"
                        disabled={!draft.items.length}
                      >
                        Save privately
                      </button>
                    )}
                    <button
                      name="intent"
                      value="publish"
                      disabled={!draft.items.length}
                      className="primary"
                    >
                      {draft.id ? "Save changes" : "Publish quiz"}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="primary"
                    onClick={continueToSave}
                  >
                    Continue to save
                  </button>
                )}
              </div>
            </form>
          )}
          {screen === "invite" && (
            <article>
              <small>
                {face(guest.photo)} {modeInfo(guest.mode).label} by {guest.name}
              </small>
              <p>{guest.bio}</p>
              <h2>{guest.title}</h2>
              <p>{guest.description}</p>
              <p>
                {guestChallenge
                  ? "Guess " + guest.name + "’s exact answers. "
                  : ""}
                {guest.items.length} questions · {guest.threshold}%{" "}
                {guestChallenge ? "target" : "to match"}
              </p>
              <form
                onSubmit={form(async (f) => {
                  confirmAge(f.has("adult"));
                  go("quiz");
                })}
              >
                <label>
                  Nickname
                  <input
                    required
                    maxLength={40}
                    pattern=".*\S.*"
                    value={nickname}
                    onChange={(e) => name(e.target.value)}
                  />
                </label>
                <AgeCheck scope={"guest:" + invite()} />
                <label className="check">
                  <input
                    type="checkbox"
                    required
                    checked={guestConsent}
                    onChange={(e) => consent(e.target.checked)}
                  />{" "}
                  Share my nickname, answers and score with the creator when I
                  finish.
                </label>
                {guest.leaderboard && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={ranked}
                      onChange={(e) => rank(e.target.checked)}
                    />
                    Show my nickname and score on the top 10 leaderboard for
                    anyone with this link (optional).
                  </label>
                )}
                <button className="primary">Start quiz →</button>
              </form>
              <button
                onClick={() =>
                  run(async () => {
                    const reason = prompt("What should we review?");
                    if (reason) {
                      await call("report", { reason, id: invite() });
                      notify("Report received");
                    }
                  })
                }
              >
                Report quiz
              </button>
            </article>
          )}
          {screen === "quiz" && (
            <article>
              <small>
                Question {index + 1} of {guest.items.length}
              </small>
              <progress value={index + 1} max={guest.items.length} />
              <h3 aria-live="polite">{guest.items[index].prompt}</h3>
              {current.kind === "multi" ? (
                <>
                  <p>
                    {guestChallenge
                      ? "Select all the answers you think they picked. Only an exact set scores points."
                      : "Choose one or more. Your score reflects how many picks you share."}
                  </p>
                  {current.options.map((o: string, j: number) => (
                    <label
                      key={j}
                      className={
                        "option " + (picks.includes(j) ? "selected" : "")
                      }
                    >
                      <input
                        type="checkbox"
                        checked={picks.includes(j)}
                        onChange={() =>
                          choose([
                            ...answers.slice(0, index),
                            toggleChoice(picks, j),
                          ])
                        }
                      />
                      {o}
                    </label>
                  ))}
                  <button
                    className="primary"
                    disabled={!picks.length}
                    onClick={() => submitChoice(picks)}
                  >
                    {index === guest.items.length - 1
                      ? "Submit answers"
                      : "Next →"}
                  </button>
                </>
              ) : (
                <>
                  {index === guest.items.length - 1 && (
                    <p>Choose your last answer to submit and see your score.</p>
                  )}
                  {current.kind === "scale" && <p>1 is low · 5 is high</p>}
                  <div className={current.kind === "scale" ? "scale" : ""}>
                    {current.options.map((o: string, j: number) => (
                      <button
                        className={
                          "option " + (answers[index] === j ? "selected" : "")
                        }
                        key={index + "-" + j}
                        onClick={() => submitChoice(j)}
                      >
                        {current.kind !== "scale" && (
                          <span>{String.fromCharCode(65 + j)}</span>
                        )}
                        {o}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <button onClick={() => (index ? step(index - 1) : go("invite"))}>
                ← Back
              </button>
            </article>
          )}
          {screen === "result" && (
            <article>
              <div className="score">
                <small>{result.title || "Your compatibility"}</small>
                {result.name && (
                  <p>
                    With {result.name} · {result.threshold}%{" "}
                    {result.mode === "bestie" ? "target" : "to match"}
                  </p>
                )}
                <h1>
                  <em>{result.score}%</em>
                </h1>
                <h3>{outcome(result)}</h3>
              </div>
              <ResultCard result={result} />
              {result.leaderboard && (
                <Leaderboard id={invite()!} revision={result.revision} />
              )}
              {result.matched && !result.sent && (
                <form
                  onSubmit={form(async (f) => {
                    await call("contact", {
                      receipt: result.receipt,
                      contact: {
                        network: f.get("network"),
                        handle: f.get("handle"),
                        message: f.get("message"),
                      },
                      adult: f.has("contactConsent"),
                      consent: f.has("contactConsent"),
                    });
                    const updated = { ...result, sent: true };
                    reveal(updated);
                    localStorage.setItem(
                      "receipt:" + invite(),
                      JSON.stringify(updated),
                    );
                  })}
                >
                  <p>Want to stay in touch? This is optional.</p>
                  <ContactFields />
                  <label className="check">
                    <input name="contactConsent" required type="checkbox" /> I’m
                    18+ and agree to share these details with the creator.
                  </label>
                  <button className="primary">Share contact</button>
                </form>
              )}
              {result.sent && <p>Contact shared with the creator.</p>}
              <p>
                The creator can see your nickname, answers and score. To remove
                your response, reopen this link in the same browser before
                clearing site data.
              </p>
              <button
                onClick={() =>
                  run(async () => {
                    if (confirm("Remove answers and contact details?")) {
                      await call("withdraw", { receipt: result.receipt });
                      localStorage.removeItem("receipt:" + invite());
                      location.href = "/";
                    }
                  })
                }
              >
                Delete my response
              </button>
              <a className="primary" href="/">
                Create your own quiz →
              </a>
            </article>
          )}
        </fieldset>
      </ThemedMain>
      <footer>
        <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a>
      </footer>
    </>
  );
}
