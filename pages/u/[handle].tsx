import Head from "next/head";
import { query } from "../../lib/db";
import { slugPattern } from "../../lib/formats";
import { quizPath } from "../../components/Sharing";
export async function getServerSideProps({ params }: any) {
  if (!slugPattern.test(params.handle)) return { notFound: true };
  const profile = await query("directory", { handle: params.handle });
  return profile ? { props: { profile } } : { notFound: true };
}
export default function Public({ profile: p }: any) {
  return (
    <main className="directory">
      <Head>
        <title>{p.name + " · Are We a Match?"}</title>
        <meta name="robots" content="noindex" />
      </Head>
      <a className="logo" href="/">
        ♥ Are We a Match?
      </a>
      <article>
        {p.photo?.startsWith("https://") ? (
          <img className="face" alt="" src={p.photo} />
        ) : (
          p.photo
        )}
        <h2>{p.name}</h2>
        <p>{p.bio}</p>
        <small>Public quizzes</small>
        {p.links.map((q: any) => (
          <a className="option" key={q.id} href={quizPath(q.id, q.slug)}>
            {q.title} →
          </a>
        ))}
        {!p.links.length && <p>No live quizzes here yet.</p>}
      </article>
    </main>
  );
}
