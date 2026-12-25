import { Portrait } from "../../components/Profile";
import Head from "next/head";
import { query } from "../../lib/db";
import { slugPattern } from "../../lib/formats";
import { quizPath } from "../../components/Sharing";
export async function getServerSideProps({ params }: any) {
  if (!slugPattern.test(params.handle)) return { notFound: true };
  const profile = await query("directory", { handle: params.handle });
  return profile
    ? { props: { profile, handle: params.handle } }
    : { notFound: true };
}
export default function Public({ profile: p, handle }: any) {
  return (
    <main className="directory">
      <Head>
        <title>{p.name + " · Are We a Match?"}</title>
        <meta name="robots" content="noindex" />
      </Head>
      <a className="logo" href="/">
        ♥ Are We a Match?
      </a>
      <article className="identity">
        <div className="cover">
          <img src="/hearts.svg" alt="" />
        </div>
        <div className="inset">
          <Portrait value={p.photo || "🍒"} />
          <h1>{p.name}</h1>
          <span className="handle">@{handle}</span>
          {p.bio && <p>{p.bio}</p>}
          {p.links.length ? (
            <section className="quizShelf">
              <h2>Public quizzes</h2>
              {p.links.map((q: any) => (
                <a className="option" key={q.id} href={quizPath(q.id, q.slug)}>
                  {q.title} <span aria-hidden="true">→</span>
                </a>
              ))}
            </section>
          ) : (
            <section className="emptyShelf">
              <svg
                aria-hidden="true"
                width="92"
                height="66"
                viewBox="0 0 92 66"
              >
                <g stroke="#49202c" strokeWidth="2">
                  <rect
                    x="18"
                    y="10"
                    width="38"
                    height="48"
                    rx="7"
                    fill="#ffc4af"
                    transform="rotate(-15 37 34)"
                  />
                  <g transform="rotate(10 53 33)">
                    <rect
                      x="33"
                      y="7"
                      width="40"
                      height="52"
                      rx="7"
                      fill="white"
                    />
                    <path
                      d="M46 26a7 7 0 1 1 10 6q-3 1-3 5m0 7v.5"
                      fill="none"
                      stroke="#bd2249"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                  </g>
                </g>
                <path
                  d="M8 10v10M3 15h10m70 27v12m-6-6h12"
                  stroke="#bd2249"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
              <h2>No public quizzes yet</h2>
              <p>
                Have a quiz link from {p.name}? You can still open it directly.
              </p>
            </section>
          )}
        </div>
      </article>
      <a className="browsePublic" href="/">
        Explore dating, friendship and bestie templates →
      </a>
    </main>
  );
}
