import Head from "next/head";
export default function Terms() {
  return (
    <main className="directory">
      <Head>
        <title>Terms · Are We a Match?</title>
      </Head>
      <a href="/">← Are We a Match?</a>
      <article>
        <h2>Terms of service</h2>
        <p>
          Use this service only if you are 18 or older. By using the service you
          agree to these terms and acknowledge the{" "}
          <a href="/privacy">privacy policy</a>.
        </p>
        <h3>Respect people’s choices</h3>
        <p>
          Only share content and contact details you have permission to share.
          Do not impersonate people, harass them, send spam, collect sensitive
          information, manipulate scores or bypass participation limits. Keep
          responses private. A match alone gives no permission to contact
          someone. Stop if asked.
        </p>
        <h3>Quiz results</h3>
        <p>
          Scores reflect quiz preferences for entertainment. We do not verify
          ages, identities or compatibility. Use caution when contacting people.
          You can report a quiz from its invitation screen. Abusive content or
          access may be removed.
        </p>
        <a href="https://github.com/Truella/areweamatch/issues">
          Contact support
        </a>
      </article>
    </main>
  );
}
