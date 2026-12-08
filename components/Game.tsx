"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/Button";
import { Play } from "@/components/Play";
import type { Episode, EpisodeIndex } from "@/lib/engine/types";
import { pickEpisode } from "@/lib/game";
import { useEpisodeFile } from "@/lib/useEpisodeFile";

function Notice({ message, action, onAction }: { message: string; action?: string; onAction?: () => void }) {
  return (
    <div className="mt-8 flex flex-wrap items-center gap-3 text-muted" role="status">
      <p>{message}</p>
      {action && <Button onClick={onAction}>{action}</Button>}
    </div>
  );
}

/**
 * Loads the episode named in ?e=<id>, or a random one, and runs a game on it.
 * It reads the URL, so the page wraps it in Suspense.
 */
export function Game() {
  // An empty ?e= counts as no request.
  const requested = useSearchParams().get("e") || null;
  // The random pick: a draw in [0, 1), and the episode it must not repeat.
  const [pick, setPick] = useState<{ draw: number; not?: string }>(() => ({ draw: Math.random() }));
  const index = useEpisodeFile<EpisodeIndex>("index.json");

  // Only ids from the index are ever requested, so ?e= can't point elsewhere.
  const ids = index.data?.episodes.map((episode) => episode.id);
  let id: string | null = null;
  if (ids) {
    if (requested === null) id = pickEpisode(ids, pick.draw, pick.not);
    else if (ids.includes(requested)) id = requested;
  }
  const episode = useEpisodeFile<Episode>(id === null ? null : `${id}.json`);

  function playRandom() {
    setPick({ draw: Math.random(), not: id ?? undefined });
    // Drop ?e= so that a reload doesn't bring the old episode back.
    if (requested !== null) window.history.replaceState(null, "", window.location.pathname);
  }

  if (index.failed) {
    return <Notice message="Couldn't load the episode list." action="Try again" onAction={index.retry} />;
  }
  if (!ids) return <Notice message="Loading…" />;
  if (id === null) {
    return (
      <Notice
        message={`There's no episode "${requested}".`}
        action="Play a random episode"
        onAction={playRandom}
      />
    );
  }
  if (episode.failed) {
    return <Notice message={`Couldn't load episode ${id}.`} action="Try again" onAction={episode.retry} />;
  }
  if (!episode.data) return <Notice message="Loading…" />;
  return <Play key={id} episode={episode.data} onPlayAgain={playRandom} />;
}
