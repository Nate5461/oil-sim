import { Suspense } from "react";
import { Game } from "@/components/Game";
import { DEFAULT_CONFIG } from "@/lib/engine/config";

export default function Home() {
  const { historyDays, playDays } = DEFAULT_CONFIG;
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <h1 className="font-serif text-4xl">Oil Sim</h1>
      <p className="mt-4 text-muted">
        A blind oil-trading game on real WTI crude prices. You see {historyDays} days of
        history, then trade the next {playDays} one day at a time: go long if you think the
        price will rise, short if you think it will fall, or stay flat. The dates stay hidden
        until the end.
      </p>
      {/* Game reads ?e= from the URL, which a static page can only do in the browser. */}
      <Suspense fallback={<p className="mt-8 text-muted">Loading…</p>}>
        <Game />
      </Suspense>
    </main>
  );
}
