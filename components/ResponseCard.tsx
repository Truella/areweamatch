import { modeInfo } from "../lib/modes";
import { useState } from "react";
import { destination, networks, readContact } from "../lib/contact";
import { agreement, display } from "../lib/formats";
import { Dropdown } from "./Dropdown";

export function ContactFields() {
  const [network, set] = useState("Instagram");
  const phone = network === "Phone" || network === "WhatsApp";
  const label = phone
    ? "Phone number"
    : network === "Email"
      ? "Email address"
      : network === "Other"
        ? "Contact details"
        : network + " username";
  return (
    <>
      <Dropdown
        label="Contact method"
        name="network"
        value={network}
        onChange={set}
        options={networks}
      />
      <label>
        {label}
        <input
          key={network}
          name="handle"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          type={phone ? "tel" : network === "Email" ? "email" : "text"}
          required
          pattern=".*\S.*"
          maxLength={120}
          placeholder={
            phone
              ? "Include country code"
              : network === "Email"
                ? "you@example.com"
                : network === "Other"
                  ? "HTTPS link or contact details"
                  : "@username"
          }
        />
      </label>
      <label>
        Message <span className="hint">Optional</span>
        <textarea
          rows={3}
          name="message"
          maxLength={240}
          placeholder="Say hello…"
        />
      </label>
    </>
  );
}

function ContactBlock({ raw }: { raw: string }) {
  const { network, handle, message } = readContact(raw);
  const href = destination(network, handle);
  return (
    <section className="contactBlock">
      <small>{network}</small>
      {href ? (
        <a
          href={href}
          target={href.startsWith("https:") ? "_blank" : undefined}
          rel="noopener noreferrer"
        >
          {handle}
          <span aria-hidden="true"> →</span>
        </a>
      ) : (
        <b>{handle}</b>
      )}
      {message && (
        <>
          <small>Message</small>
          <div>{message}</div>
        </>
      )}
    </section>
  );
}
export function ResponseCard({
  response: r,
  remove,
}: {
  response: any;
  remove: () => void;
}) {
  return (
    <details className="responseCard">
      <summary>
        <span className="responseName">{r.nickname}</span>
        <span className="percentage">{r.score}%</span>
        <span className="responseBadges">
          <span className={r.matched ? "live" : "paused"}>
            {r.snapshot.mode === "bestie"
              ? r.matched
                ? "Target reached"
                : "Below target"
              : r.matched
                ? "Matched"
                : "Didn’t match"}
          </span>
          {r.contact && <span>Contact shared</span>}
        </span>
      </summary>
      <div className="responseMeta">
        {modeInfo(r.snapshot.mode).label} · {r.snapshot.title}
        <time dateTime={r.created}>
          {new Date(r.created).toLocaleString(undefined, {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </time>
      </div>
      {r.contact && <ContactBlock raw={r.contact} />}
      {r.snapshot.items.map((q: any, i: number) => (
        <section className="comparison" key={i}>
          <b>{q.prompt}</b>
          <dl>
            <dt>{r.nickname}</dt>
            <dd
              className={
                agreement(q.key, r.answers[i], q.kind) === 1 ? "same" : ""
              }
            >
              {display(q.options, r.answers[i])}
            </dd>
            <dt>You</dt>
            <dd>{display(q.options, q.key)}</dd>
          </dl>
        </section>
      ))}
      <button onClick={() => confirm("Delete this response?") && remove()}>
        Delete response
      </button>
    </details>
  );
}
