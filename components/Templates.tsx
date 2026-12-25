import { useState } from "react";
import { type Mode, modes } from "../lib/modes";
import { templates } from "../lib/templates";
import { Dropdown } from "./Dropdown";

type Question = {
  prompt: string;
  options: string[];
  key: number | number[];
  weight: number;
  kind?: string;
};
type Draft = { mode: Mode; title: string; items: Question[] };
export function Templates({
  draft,
  edit,
}: {
  draft: Draft;
  edit: (next: Draft) => void;
}) {
  const [selection, select] = useState("");
  const sets = templates[draft.mode];
  const preview = sets.find((t) => t.title === selection);
  const additions =
    preview?.items.filter(
      (q) => !draft.items.some((existing) => existing.prompt === q.prompt),
    ) ?? [];
  const fits = draft.items.length + additions.length <= 50;
  return (
    <section className="templates">
      <Dropdown
        wide
        label="Start from template"
        placeholder={`Browse ${sets.length} templates`}
        value={selection}
        options={sets.map(({ title, items }) => ({
          value: title,
          text: `${title} · ${items.length}`,
        }))}
        onChange={select}
      />
      {preview && (
        <div className="templatePreview">
          <ol>
            {preview.items.map((q: Question) => (
              <li key={q.prompt}>
                {q.prompt}
                <small>
                  {q.kind === "scale"
                    ? "Scale · 1 to 5"
                    : (q.kind === "multi" ? "Checkboxes · " : "") +
                      q.options.join(" / ")}
                </small>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="primary"
            onClick={() => {
              if (
                draft.items.length &&
                JSON.stringify(draft.items) !== JSON.stringify(sets[0].items) &&
                !confirm(
                  "Replace your current questions and answers with this template?",
                )
              )
                return;
              const useTitle =
                draft.title === modes[draft.mode].title ||
                !draft.title.trim() ||
                sets.some((t) => t.title === draft.title);
              edit({
                ...draft,
                title: useTitle ? preview.title : draft.title,
                items: preview.items,
              });
              select("");
            }}
          >
            Use template
          </button>
          {draft.items.length > 0 &&
            (additions.length === 0 ? (
              <small>All questions are already in your quiz.</small>
            ) : fits ? (
              <button
                type="button"
                onClick={() => {
                  edit({ ...draft, items: [...draft.items, ...additions] });
                  select("");
                }}
              >
                Add {additions.length} new{" "}
                {additions.length === 1 ? "question" : "questions"}
              </button>
            ) : (
              <small>Adding this set would exceed 50 questions.</small>
            ))}
          <button type="button" className="link" onClick={() => select("")}>
            Close preview
          </button>
        </div>
      )}
    </section>
  );
}
