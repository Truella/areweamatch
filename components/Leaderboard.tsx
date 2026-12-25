import { useState, useEffect } from "react";
type Entry = { nickname: string; score: number };
export function Leaderboard({
  id,
  revision,
}: {
  id: string;
  revision: number;
}) {
  const [rows, set] = useState<Entry[]>([]),
    [status, update] = useState("Loading scores…"),
    [attempt, refresh] = useState(0);
  useEffect(() => {
    let live = true;
    update("Loading scores…");
    async function load() {
      try {
        const response = await fetch("/api/social", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ op: "leaders", id, revision }),
          signal: AbortSignal.timeout(12000),
        });
        if (!response.ok) throw Error();
        const data = await response.json();
        if (live) {
          set(data.leaders);
          update("");
        }
      } catch {
        if (live) update("Scores unavailable. The challenge may have changed.");
      }
    }
    load();
    return () => {
      live = false;
    };
  }, [id, revision, attempt]);
  return (
    <section className="leaders">
      <div className="bar">
        <h3>Top 10 friends</h3>
        <button type="button" onClick={() => refresh(attempt + 1)}>
          Refresh scores
        </button>
      </div>
      {status ? (
        <p aria-live="polite">{status}</p>
      ) : rows.length ? (
        <ol>
          {rows.map((row, i) => (
            <li key={i}>
              <span>#{rows.findIndex((x) => x.score === row.score) + 1}</span>
              {row.nickname}
              <b>{row.score}%</b>
            </li>
          ))}
        </ol>
      ) : (
        <p>No public scores yet.</p>
      )}
      <p className="hint">
        Only friends who chose to share their scores appear here.
      </p>
    </section>
  );
}
