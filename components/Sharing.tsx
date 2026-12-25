import { outcome, modeInfo } from "../lib/modes";
import { useState } from "react";
export function quizPath(id: string, slug?: string) {
  return slug ? "/q/" + slug : "/?q=" + id;
}
export function QR({ url }: { url: string }) {
  const [src, set] = useState("");
  const [failed, error] = useState(false);
  return (
    <>
      <button
        onClick={async () => {
          if (src) return set("");
          try {
            const qr = await import("qrcode");
            set(
              await qr.toDataURL(url, {
                width: 420,
                color: { dark: "#341c2b" },
              }),
            );
          } catch {
            error(true);
          }
        }}
      >
        {src ? "Hide QR" : "QR code"}
      </button>
      {failed && (
        <p role="alert">Can’t generate a QR code. Copy the link instead.</p>
      )}
      {src && (
        <a className="qr" href={src} download="quiz.png">
          <img width="210" src={src} alt="Scan to open this quiz" />
          Download QR code ↓
        </a>
      )}
    </>
  );
}
export function ResultCard({ result }: { result: any }) {
  const [error, set] = useState(false);
  const text =
    result.mode === "bestie"
      ? "You earned " +
        result.score +
        "% of the available points by guessing their answers."
      : result.mode === "friendship"
        ? result.matched
          ? "Try planning a hangout together. Which answers would you compare first?"
          : "Different routines can work. Talk about how often you like to check in."
        : result.score === 100
          ? "You picked the same answers on every question."
          : result.matched
            ? "You cleared the match score by " +
              (result.score - result.threshold) +
              " points."
            : "You were " +
              (result.threshold - result.score) +
              " points away from a match.";
  function download() {
    try {
      const c = document.createElement("canvas");
      c.width = 1080;
      c.height = 1350;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle =
        result.mode === "bestie"
          ? "#e9dcff"
          : result.mode === "friendship"
            ? "#d8f0df"
            : "#ffdedf";
      ctx.fillRect(0, 0, 1080, 1350);
      ctx.fillStyle = "#fff8ee";
      ctx.beginPath();
      ctx.roundRect(60, 60, 960, 1230, 62);
      ctx.fill();
      ctx.textAlign = "center";
      function line(value: string, size: number, y: number, color = "#351b2b") {
        ctx.font = "bold " + size + "px Georgia";
        ctx.fillStyle = color;
        ctx.fillText(value, 540, y, 870);
      }
      line("Are We a Match?", 70, 240);
      line(modeInfo(result.mode).label, 86, 505, "#cc2551");
      line(result.score + "%", 260, 805, "#cc2551");
      line(outcome(result), 65, 965);
      line(location.hostname, 39, 1190);
      const a = document.createElement("a");
      a.download = "my-match.png";
      a.href = c.toDataURL();
      a.click();
    } catch {
      set(true);
    }
  }
  return (
    <>
      {result.threshold && <p>{text}</p>}
      <button onClick={download}>Download result card ↓</button>
      <p className="hint">
        Your card shows the score and match status. Names, answers and contact
        details stay off the card.
      </p>
      {error && (
        <p role="alert">Download unavailable. Try a different browser.</p>
      )}
    </>
  );
}
