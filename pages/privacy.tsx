import Head from "next/head";
export default function Privacy() {
  return (
    <main className="directory">
      <Head>
        <title>Privacy · Are We a Match?</title>
      </Head>
      <a href="/">← Are We a Match?</a>
      <article>
        <h2>Privacy policy</h2>
        <p>
          Creators sign in through Supabase using email or Google. We use your
          account ID and email to sign you in, connect your quizzes to you and
          send optional match alerts. Google sign-in can provide your name and
          picture. We do not automatically publish your Google profile.
        </p>
        <h3>What others see</h3>
        <p>
          For a Bestie challenge, you can separately opt into the top 10
          leaderboard. Anyone with the invitation link can then see your
          nickname and score if you rank. Withdrawing removes your entry.
        </p>
        <p>
          Anyone with an active quiz link can see the creator’s display name,
          bio, avatar and quiz. Link previews may be cached by other apps.
          Uploaded avatars are public. A public handle creates a profile page
          listing only quizzes you choose to list.
        </p>
        <p>
          The creator sees your nickname, answers, score, submission time and
          any contact details you choose to share. Classic quiz links reveal
          both sets of answers to anyone with the link after completion. Classic
          links expire after seven days.
        </p>
        <h3>Storage and removal</h3>
        <p>
          When you start sign-in from the quiz editor, this browser keeps a copy
          of your questions and answers for sign-in. The app removes it when you
          resume after sign-in or discard it. Unclaimed copies expire after an
          hour and are cleared the next time you open the home page. Avoid
          shared browsers for private quizzes.
        </p>
        <p>
          Vercel hosts the app. Supabase stores accounts, quizzes, responses,
          reports and uploaded photos. Resend processes email addresses for
          enabled match alerts. Your browser stores sign-in data, submission
          identifiers and result receipts. We use network addresses for
          temporary request limits.
        </p>
        <p>
          Responses remain until removed. To delete yours, reopen the invitation
          in the same browser and select Delete my response before clearing site
          data. Creators can delete responses or entire quizzes. These actions
          cannot remove copies someone has saved. Reports go to manual review.
        </p>
        <p>
          For help with privacy or account deletion, request a private follow-up
          from{" "}
          <a href="https://github.com/Truella/areweamatch/issues">
            contact support
          </a>
          . This issue tracker is public. Never post personal data, passwords or
          login links.
        </p>
        <a href="/terms">Terms of service</a>
      </article>
    </main>
  );
}
