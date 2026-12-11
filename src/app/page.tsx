import Link from "next/link";
import TopBar from "@/components/TopBar";

const FEATURES = [
  {
    title: "Zero-manual story bible",
    body: "Injuries, item ownership, secret identities and timeline are extracted from your episodes automatically. No wiki to maintain, no spreadsheet to update after every chapter.",
  },
  {
    title: "Plot-hole radar with evidence",
    body: "Paste a new draft and LoreKeeper flags contradictions with the exact new quote, the exact past canon quote, and the episode it came from — plus a minimal fix.",
  },
  {
    title: "Intentional twists stay intentional",
    body: "Character lying? A planned reveal? Mark an alert as an intentional twist and it is written into the state timeline instead of nagging you forever.",
  },
  {
    title: "English & 中文 drafts",
    body: "Built for novelists, short-drama scriptwriters and game narrative designers writing in English or Chinese. The workbench UI stays clean and in English.",
  },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen">
      <TopBar />

      <section className="mx-auto max-w-6xl px-6 pb-16 pt-16 text-center sm:pt-24">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-amber-500">
          For novelists · short-drama writers · game narrative designers
        </p>
        <h1 className="font-display mx-auto mt-6 max-w-3xl text-4xl leading-tight sm:text-6xl">
          Your hero broke his arm in Episode 3.
          <span className="text-amber-500"> Episode 6 just forgot.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-stone-300 sm:text-lg">
          LoreKeeper is a story-consistency state machine. It tracks who is
          injured, who holds what, and who knows which secret across every
          episode — then catches your draft eating its own lore, with evidence.
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link
            href="/demo"
            className="rounded-full bg-amber-600 px-8 py-4 text-base font-semibold text-white shadow-lg shadow-amber-900/40 transition hover:bg-amber-500"
          >
            Launch Judge Demo (No Sign-Up)
          </Link>
          <a
            href="#how"
            className="rounded-full border border-stone-600 px-8 py-4 text-base font-semibold text-stone-200 transition hover:border-amber-500 hover:text-amber-400"
          >
            How it works
          </a>
        </div>
        <p className="mt-4 text-sm text-stone-400">
          Pre-loaded with <em>The Forged Crown</em> — five analyzed episodes and
          a sixth draft hiding three plot holes. Find them in five seconds.
        </p>
      </section>

      <section
        id="how"
        className="mx-auto grid max-w-6xl gap-6 px-6 pb-20 sm:grid-cols-2"
      >
        {FEATURES.map((f) => (
          <article
            key={f.title}
            className="rounded-2xl border border-[var(--color-night-line)] bg-[var(--color-night-soft)] p-6"
          >
            <h2 className="font-display text-xl text-amber-400">{f.title}</h2>
            <p className="mt-3 leading-relaxed text-stone-300">{f.body}</p>
          </article>
        ))}
      </section>

      <section className="border-t border-[var(--color-night-line)]">
        <div className="mx-auto max-w-6xl px-6 py-14">
          <h2 className="font-display text-2xl">The three hidden plot holes</h2>
          <ol className="mt-6 grid gap-4 text-stone-300 sm:grid-cols-3">
            <li className="rounded-xl bg-[var(--color-night-soft)] p-5">
              <span className="font-semibold text-red-400">PHYSICAL_STATE</span>
              <p className="mt-2">
                A shattered right arm, bound in a splint since Ep 3 — suddenly
                drawing a heavy broadsword.
              </p>
            </li>
            <li className="rounded-xl bg-[var(--color-night-soft)] p-5">
              <span className="font-semibold text-red-400">ITEM_OWNERSHIP</span>
              <p className="mt-2">
                The Royal Signet Ring was stolen in Ep 4. It cannot glint on
                its former owner&apos;s finger in Ep 6.
              </p>
            </li>
            <li className="rounded-xl bg-[var(--color-night-soft)] p-5">
              <span className="font-semibold text-red-400">SECRET_LEAK</span>
              <p className="mt-2">
                Captain Mira still believes he is a commoner in Ep 5. She
                cannot kneel and whisper “Your Highness” in Ep 6.
              </p>
            </li>
          </ol>
          <div className="mt-10 text-center">
            <Link
              href="/demo"
              className="inline-block rounded-full bg-amber-600 px-8 py-4 font-semibold text-white transition hover:bg-amber-500"
            >
              Launch Judge Demo (No Sign-Up)
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--color-night-line)] py-8 text-center text-sm text-stone-500">
        LoreKeeper · AWS Amplify Your Ideas hackathon entry · #personal-expression
        · Demo data is original seed fiction written for this entry.
      </footer>
    </main>
  );
}
