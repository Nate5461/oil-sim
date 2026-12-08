import { useEffect, useState } from "react";
import { episodeFileUrl } from "./game";

interface Result<T> {
  path: string;
  attempt: number;
  /** Missing when the request failed. */
  data?: T;
}

export interface EpisodeFile<T> {
  /** The parsed file, once it has loaded. */
  data?: T;
  failed: boolean;
  /** Requests the file again after a failure. */
  retry: () => void;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

/**
 * Loads a JSON file from public/episodes/, such as "index.json" or
 * "reveal/042.json". Pass null to load nothing yet. While the request is
 * running, `data` is undefined and `failed` is false.
 */
export function useEpisodeFile<T>(path: string | null): EpisodeFile<T> {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);

  useEffect(() => {
    if (path === null) return;
    // Set when the path changes or the component goes away mid-request.
    let stale = false;
    getJson<T>(episodeFileUrl(path)).then(
      (data) => {
        if (!stale) setResult({ path, attempt, data });
      },
      () => {
        if (!stale) setResult({ path, attempt });
      },
    );
    return () => {
      stale = true;
    };
  }, [path, attempt]);

  // A result for an earlier path or attempt means this one is still loading.
  const current = result?.path === path && result.attempt === attempt ? result : null;
  return {
    data: current?.data,
    failed: current !== null && current.data === undefined,
    retry: () => setAttempt((n) => n + 1),
  };
}
