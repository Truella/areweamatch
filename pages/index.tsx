import Head from "next/head";
import { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import { questions } from "../lib/questions";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const auth = url && key ? createClient(url, key) : null;
function item([prompt, ...options]: string[]) {
  return { prompt, options, key: 0, weight: 1 };
}
const fresh = () => ({
  title: "Are we a match?",
  description: "",
  threshold: 70,
  items: questions.map(item),
});
export function getServerSideProps() {
  return {
    props: {
      demo:
        process.env.NODE_ENV === "development" &&
        process.env.LOCAL_DEMO === "1" &&
        !process.env.SUPABASE_SECRET_KEY,
    },
  };
}
export default function Home({ demo }: { demo: boolean }) {
  const [screen, set] = useState("loading"),
    [error, err] = useState(""),
    [busy, lock] = useState(false),
    [data, store] = useState<any>({ quizzes: [], responses: [] }),
    [draft, edit] = useState<any>(fresh),
    [guest, load] = useState<any>({}),
    [answers, choose] = useState<number[]>([]),
    [index, step] = useState(0),
    [nickname, name] = useState(""),
    [result, reveal] = useState<any>({}),
    [filter, filterBy] = useState("All"),
    [selected, pick] = useState(""),
    [order, sort] = useState("Newest"),
    [notice, notify] = useState(""),
    [avatar, photo] = useState("🍒");
  const started = useRef(false);
  const go = (s: string) => {
    set(s);
    err("");
    notify("");
    window.scrollTo(0, 0);
  };
  const invite = () => new URLSearchParams(location.search).get("q");
  async function call(op: string, payload: any = {}) {
    const token = demo
      ? localStorage.creator
      : (await auth?.auth.getSession())?.data.session?.access_token;
    const r = await fetch("/api/social", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + (token || ""),
      },
      body: JSON.stringify({ ...payload, op }),
    });
    const d = await r.json();
    if (!r.ok) throw Error(d.error);
    return d;
  }
  async function run(fn: () => Promise<any>) {
    if (busy) return;
    lock(true);
    err("");
    try {
      await fn();
    } catch (e: any) {
      err(e.message);
      set((s) => (s === "loading" ? "home" : s));
    } finally {
      lock(false);
    }
  }
  async function dashboard() {
    const d = await call("dashboard");
    store(d);
    photo(d.profile?.photo || "🍒");
    go(d.profile ? "dashboard" : "profile");
  }
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    run(async () => {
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
        return dashboard();
      go("home");
    });
  }, []);
  useEffect(() => {
    if (screen !== "dashboard") return;
    let live = true;
    const t = setInterval(async () => {
      try {
        const d = await call("dashboard");
        if (live) {
          if (d.responses.length > data.responses.length)
            notify("New response from " + d.responses[0].nickname);
          store(d);
        }
      } catch {
        if (live) err("Refresh failed. Please reload.");
      }
    }, 15000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [screen, data.responses.length]);
  const form =
    (fn: (f: FormData) => Promise<any>) =>
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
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
        return dashboard();
      }
      go("login");
    });
  const adult = (
    <label className="check">
      <input type="checkbox" required /> I’m 18 or older
    </label>
  );
  const { quizzes, responses, profile } = data;
  const rows = responses.filter((r: any) => !selected || selected === r.quiz),
    matches = rows.filter((r: any) => r.matched).length;
  const change = (i: number, attrs: any) =>
    edit({
      ...draft,
      items: draft.items.map((x: any, j: number) =>
        j === i ? { ...x, ...attrs } : x,
      ),
    });
  const face = (s: string) =>
    s?.startsWith("https://") ? <img className="face" src={s} alt="" /> : s;
  return (
    <>
      <Head>
        <title>Are We a Match? · Compatibility quizzes</title>
        <meta
          name="description"
          content="Make your own compatibility quiz, share one link and find out who matches."
        />
      </Head>
      <header>
        <a href="/" className="logo">
          <i>♥</i> Are We a Match?
        </a>
        {screen === "home" ? (
          <button onClick={start}>Creator sign in ↗</button>
        ) : profile ? (
          <button onClick={() => go("dashboard")}>Dashboard</button>
        ) : (
          <a href="/classic.html">Classic quiz ↗</a>
        )}
      </header>
      <main aria-busy={busy}>
        {demo && (
          <small>Local demo · This browser only · Use sample data</small>
        )}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <fieldset disabled={busy}>
          {screen === "loading" && <p>Loading…</p>}
          {screen === "home" && (
            <section className="hero">
              <div>
                <small>Compatibility quizzes · 18+</small>
                <h1>
                  Who’s on your
                  <br />
                  <em>wavelength?</em>
                </h1>
                <p>
                  Pick your questions, set your match score and share one link.
                  See who clicks with you and who wants to stay in touch.
                </p>
                <button className="primary" onClick={start}>
                  Create my quiz　→
                </button>
                <a className="classic" href="/classic.html">
                  Try the classic two-person quiz
                </a>
              </div>
              <aside>
                <img src="/hearts.svg" alt="Two smiling hearts holding hands" />
                <article>
                  <small>Sample question　 01 / 10</small>
                  <h3>What’s your ideal Friday night?</h3>
                  {questions[0].slice(1).map((x, i) => (
                    <button
                      key={x}
                      className={
                        "option " + ((answers[0] ?? 0) === i ? "selected" : "")
                      }
                      onClick={() => choose([i])}
                    >
                      {x}
                      <span>{(answers[0] ?? 0) === i ? "✓" : "○"}</span>
                    </button>
                  ))}
                </article>
              </aside>
            </section>
          )}
          {screen === "login" && (
            <article>
              <h2>Creator sign in</h2>
              {auth ? (
                <>
                  <form
                    onSubmit={form(async (f) => {
                      const { error } = await auth.auth.signInWithOtp({
                        email: String(f.get("email")),
                        options: { emailRedirectTo: location.origin },
                      });
                      if (error) throw error;
                      notify("Check your inbox for a sign-in link.");
                    })}
                  >
                    <input
                      required
                      type="email"
                      name="email"
                      placeholder="Email address"
                    />
                    <button className="primary">Email me a link</button>
                  </form>
                  <button
                    onClick={() =>
                      run(async () => {
                        const { error } = await auth.auth.signInWithOAuth({
                          provider: "google",
                          options: { redirectTo: location.origin },
                        });
                        if (error) throw error;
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
          {screen === "profile" && (
            <article>
              <h2>Your public profile</h2>
              <form
                onSubmit={form(async (f) => {
                  let value = avatar;
                  const file = f.get("image") as File;
                  if (!demo && auth && file?.size) {
                    const uid = (await auth.auth.getUser()).data.user!.id;
                    const bucket = auth.storage.from("avatars"),
                      path = uid + "/" + crypto.randomUUID();
                    const { error } = await bucket.upload(path, file);
                    if (error) throw error;
                    value = bucket.getPublicUrl(path).data.publicUrl;
                  }
                  await call("profile", {
                    name: f.get("name"),
                    bio: f.get("bio"),
                    photo: value,
                    adult: true,
                  });
                  await dashboard();
                })}
              >
                <label>
                  Display name
                  <input
                    name="name"
                    defaultValue={profile?.name}
                    required
                    maxLength={40}
                  />
                </label>
                <label>
                  Short bio
                  <input
                    name="bio"
                    defaultValue={profile?.bio}
                    maxLength={180}
                  />
                </label>
                {["🍒", "🌻", "🌙", "🪴"].map((a) => (
                  <button
                    type="button"
                    key={a}
                    aria-pressed={a === avatar}
                    onClick={() => photo(a)}
                  >
                    {a}
                  </button>
                ))}
                {!demo && (
                  <label>
                    Public photo
                    <input
                      type="file"
                      name="image"
                      accept="image/png,image/jpeg,image/webp"
                    />
                  </label>
                )}
                {adult}
                <button className="primary">Save profile</button>
              </form>
            </article>
          )}
          {screen === "dashboard" && (
            <>
              <div className="bar">
                <h2>
                  {face(profile.photo)} {profile.name}
                </h2>
                <button onClick={() => go("profile")}>Edit profile</button>
                <button
                  onClick={() =>
                    run(async () => {
                      if (demo) delete localStorage.creator;
                      else await auth?.auth.signOut();
                      location.href = "/";
                    })
                  }
                >
                  {demo ? "Reset demo access" : "Sign out"}
                </button>
              </div>
              <div className="bar">
                <h3>My quizzes</h3>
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
                <p>Start with ten ready-made questions or write your own.</p>
              )}
              {quizzes.map((q: any) => (
                <article key={q.id}>
                  <small>
                    {q.active ? "Live" : "Paused"} · {q.views} opens ·{" "}
                    {q.spec.threshold}% to match
                  </small>
                  <h3>{q.spec.title}</h3>
                  <input
                    readOnly
                    aria-label="Share link"
                    value={location.origin + "/?q=" + q.id}
                    onClick={(e) => e.currentTarget.select()}
                  />
                  <button
                    onClick={() =>
                      run(async () => {
                        await navigator.clipboard.writeText(
                          location.origin + "/?q=" + q.id,
                        );
                        notify("Link copied");
                      })
                    }
                  >
                    Copy link
                  </button>
                  <button
                    onClick={() => {
                      edit({ ...q.spec, id: q.id });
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
                </article>
              ))}
              <div className="bar">
                <h3>Responses</h3>
                <select
                  aria-label="Quiz"
                  value={selected}
                  onChange={(e) => pick(e.target.value)}
                >
                  <option value="">All quizzes</option>
                  {quizzes.map((q: any) => (
                    <option key={q.id} value={q.id}>
                      {q.spec.title}
                    </option>
                  ))}
                </select>
              </div>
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
              <select
                aria-label="Status"
                value={filter}
                onChange={(e) => filterBy(e.target.value)}
              >
                {["All", "Matched", "Didn’t match", "With contact"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select
                aria-label="Sort"
                value={order}
                onChange={(e) => sort(e.target.value)}
              >
                <option>Newest</option>
                <option>Highest score</option>
              </select>
              {rows
                .filter(
                  (r: any) =>
                    filter === "All" ||
                    (filter === "With contact"
                      ? r.contact
                      : r.matched === (filter === "Matched")),
                )
                .sort((a: any, b: any) =>
                  order === "Newest" ? 0 : b.score - a.score,
                )
                .map((r: any) => (
                  <details key={r.id}>
                    <summary>
                      {r.nickname} · {r.score}% ·{" "}
                      {r.matched ? "Matched" : "Didn’t match"}{" "}
                      {r.contact ? "✉" : ""}
                    </summary>
                    <p>
                      {r.snapshot.title} ·{" "}
                      {new Date(r.created).toLocaleString()}
                    </p>
                    {r.contact && <strong>{r.contact}</strong>}
                    {r.snapshot.items.map((q: any, i: number) => (
                      <p key={i}>
                        {q.prompt}
                        <br />
                        Them — {q.options[r.answers[i]]}
                        <br />
                        You — {q.options[q.key]}
                      </p>
                    ))}
                    <button
                      onClick={() =>
                        confirm("Delete this response?") &&
                        action("removeResponse", r.id)
                      }
                    >
                      Delete response
                    </button>
                  </details>
                ))}
            </>
          )}
          {screen === "builder" && (
            <form
              onSubmit={form(async () => {
                await call("save", draft);
                await dashboard();
              })}
            >
              <h2>{draft.id ? "Edit quiz" : "Make it yours"}</h2>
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
                Minimum match (%)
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
              <p>
                Mark your preferred answer for each question. Higher weights
                count more toward the score.
              </p>
              <button
                type="button"
                onClick={() => edit({ ...draft, items: [] })}
              >
                Clear questions
              </button>
              {draft.items.map((q: any, i: number) => (
                <article key={i}>
                  <label>
                    Question {i + 1}
                    <input
                      required
                      maxLength={200}
                      value={q.prompt}
                      onChange={(e) => change(i, { prompt: e.target.value })}
                    />
                  </label>
                  {q.options.map((o: string, j: number) => (
                    <div className="check" key={j}>
                      <input
                        aria-label={"Prefer option " + (j + 1)}
                        type="radio"
                        name={"key" + i}
                        checked={q.key === j}
                        onChange={() => change(i, { key: j })}
                      />
                      <input
                        aria-label={"Option " + (j + 1)}
                        required
                        maxLength={120}
                        value={o}
                        onChange={(e) =>
                          change(i, {
                            options: q.options.map((v: string, k: number) =>
                              k === j ? e.target.value : v,
                            ),
                          })
                        }
                      />
                    </div>
                  ))}
                  Weight{" "}
                  <select
                    value={q.weight}
                    onChange={(e) => change(i, { weight: +e.target.value })}
                  >
                    {[1, 2, 3].map((w) => (
                      <option key={w}>{w}</option>
                    ))}
                  </select>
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
                </article>
              ))}
              {draft.items.length < 50 && (
                <>
                  <select
                    value=""
                    aria-label="Question bank"
                    onChange={(e) =>
                      edit({
                        ...draft,
                        items: [
                          ...draft.items,
                          item(questions[+e.target.value]),
                        ],
                      })
                    }
                  >
                    <option disabled value="">
                      Add from question bank
                    </option>
                    {questions.map(([p], i) => (
                      <option value={i} key={i}>
                        {p}
                      </option>
                    ))}
                  </select>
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
              <button disabled={!draft.items.length} className="primary">
                {draft.id ? "Save changes" : "Publish quiz"}
              </button>
            </form>
          )}
          {screen === "invite" && (
            <article>
              <small>
                {face(guest.photo)} By {guest.name}
              </small>
              <p>{guest.bio}</p>
              <h2>{guest.title}</h2>
              <p>{guest.description}</p>
              <p>
                {guest.items.length} questions · {guest.threshold}% to match
              </p>
              <form onSubmit={form(async () => go("quiz"))}>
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
                {adult}
                <label className="check">
                  <input type="checkbox" required /> Share my nickname, answers
                  and score with the creator when I finish.
                </label>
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
              <h3>{guest.items[index].prompt}</h3>
              {guest.items[index].options.map((o: string, j: number) => (
                <button
                  className={
                    "option " + (answers[index] === j ? "selected" : "")
                  }
                  key={j}
                  onClick={() =>
                    run(async () => {
                      const list = answers.slice(0, index);
                      list.push(j);
                      choose(list);
                      if (list.length < guest.items.length)
                        return step(index + 1);
                      const d = await call("answer", {
                        id: invite(),
                        nickname,
                        revision: guest.revision,
                        answers: list,
                        adult: true,
                        consent: true,
                      });
                      reveal(d);
                      go("result");
                      localStorage.setItem(
                        "receipt:" + invite(),
                        JSON.stringify(d),
                      );
                    })
                  }
                >
                  {o}
                </button>
              ))}
              <button onClick={() => (index ? step(index - 1) : go("invite"))}>
                ← Back
              </button>
            </article>
          )}
          {screen === "result" && (
            <article>
              <small>Your compatibility</small>
              <h1>
                <em>{result.score}%</em>
              </h1>
              <h3>
                {result.matched
                  ? "It’s a match!"
                  : "Below the match score this time"}
              </h3>
              {result.matched && !result.sent && (
                <form
                  onSubmit={form(async (f) => {
                    await call("contact", {
                      receipt: result.receipt,
                      contact:
                        f.get("network") +
                        " · " +
                        String(f.get("handle")).trim() +
                        " " +
                        f.get("message"),
                      adult: true,
                      consent: true,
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
                  <select name="network">
                    {[
                      "Instagram",
                      "Snapchat",
                      "TikTok",
                      "WhatsApp",
                      "Telegram",
                      "X",
                      "Email",
                      "Phone",
                      "Other",
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <input
                    name="handle"
                    required
                    pattern=".*\S.*"
                    maxLength={120}
                    placeholder="Handle, email or number"
                  />
                  <input
                    name="message"
                    maxLength={240}
                    placeholder="Optional message"
                  />
                  <label className="check">
                    <input required type="checkbox" /> I’m 18+ and agree to
                    share these details with the creator.
                  </label>
                  <button className="primary">Share contact</button>
                </form>
              )}
              {result.sent && <p>Contact shared with the creator.</p>}
              <p>Reopen this link in this browser to remove your response.</p>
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
              <a href="/">Create your own quiz →</a>
            </article>
          )}
        </fieldset>
      </main>
    </>
  );
}
