"use client";

import Link from "next/link";
import { useState } from "react";

export default function TopBar() {
  const [showAuth, setShowAuth] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-night-line)] bg-[var(--color-night)]/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="font-display text-2xl font-bold tracking-tight">
            Lore<span className="text-amber-500">Keeper</span>
          </span>
          <span className="hidden text-xs uppercase tracking-widest text-stone-400 md:inline">
            Story consistency state machine
          </span>
        </Link>
        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/demo"
            className="rounded-full bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-500 sm:px-5"
          >
            Launch Judge Demo (No Sign-Up)
          </Link>
          <button
            type="button"
            onClick={() => setShowAuth(true)}
            className="rounded-full border border-stone-600 px-4 py-2 text-sm font-semibold text-stone-200 transition hover:border-amber-500 hover:text-amber-400 sm:px-5"
          >
            Sign In / My Projects
          </button>
        </nav>
      </div>

      {showAuth && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Sign in"
          onClick={() => setShowAuth(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--color-night-line)] bg-[var(--color-night-soft)] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-2xl">Sign In / My Projects</h2>
            <p className="mt-3 leading-relaxed text-stone-300">
              Accounts are provided by <strong>Amplify Auth</strong> when
              LoreKeeper is deployed on AWS Amplify Gen 3, with each
              writer&apos;s projects stored in Amplify PostgreSQL Data behind
              row-level security.
            </p>
            <p className="mt-3 leading-relaxed text-stone-300">
              You never need an account to judge the product: the demo
              workspace is fully open.
            </p>
            <div className="mt-6 flex gap-3">
              <Link
                href="/demo"
                className="flex-1 rounded-full bg-amber-600 px-5 py-3 text-center font-semibold text-white transition hover:bg-amber-500"
                onClick={() => setShowAuth(false)}
              >
                Open Judge Demo
              </Link>
              <button
                type="button"
                className="rounded-full border border-stone-600 px-5 py-3 font-semibold text-stone-200 transition hover:border-amber-500"
                onClick={() => setShowAuth(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
