import { useState } from "react";
import { type Mode, modes } from "../lib/modes";
import { templates } from "../lib/templates";
import { Dropdown } from "./Dropdown";

export function Landing({
  begin,
}: {
  begin: (mode: Mode, index: number, choice: number | null) => void;
}) {
  const [mode, setMode] = useState<Mode>("dating");
  const [index, select] = useState(0);
  const [choice, answer] = useState<number | null>(null);
  const sets = templates[mode];
  const selected = sets[index];
  const first = selected.items[0];
  function changeTemplate(i: number) {
    select(i);
    answer(null);
  }
  return (
    <section className="hero">
      <div>
        <small>Quiz templates · 18+</small>
        <h1>
          Who’s on your
          <br />
          <em>wavelength?</em>
        </h1>
        <div className="landingModes" role="group" aria-label="Quiz type">
          {(Object.keys(modes) as Mode[]).map((key) => (
            <button
              key={key}
              aria-pressed={key === mode}
              onClick={() => {
                if (mode !== key) {
                  setMode(key);
                  changeTemplate(0);
                }
              }}
            >
              {modes[key].label}
            </button>
          ))}
        </div>
        <p>{modes[mode].intro}</p>
        <Dropdown
          wide
          label="Quiz template"
          value={String(index)}
          options={sets.map((t, i) => ({ value: String(i), text: t.title }))}
          onChange={(v) => changeTemplate(Number(v))}
        />
        <button className="primary" onClick={() => begin(mode, index, choice)}>
          Start with this template →
        </button>
        <span className="startHint">
          Edit first. Sign in to save, share and see responses.
        </span>
        <a className="classic" href="/classic.html">
          Try the classic two-person quiz
        </a>
      </div>
      <aside>
        <img src="/hearts.svg" alt="Two smiling hearts holding hands" />
        <article aria-live="polite">
          <small>
            {modes[mode].label} · 1 of {selected.items.length}
          </small>
          <h3>{first.prompt}</h3>
          {first.options.map((x, i) => (
            <button
              key={x}
              className="option"
              aria-pressed={choice === i}
              onClick={() => answer(i)}
            >
              {x}
              <span aria-hidden="true">{choice === i ? "✓" : "○"}</span>
            </button>
          ))}
          {choice !== null && (
            <button
              className="continueQuiz"
              onClick={() => begin(mode, index, choice)}
            >
              Keep my answer and continue →
            </button>
          )}
        </article>
      </aside>
    </section>
  );
}
