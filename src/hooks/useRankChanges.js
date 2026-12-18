// Tracks per-player rank changes across leaderboard updates using stable pids.
import { useEffect, useRef, useState } from "react";

// Returns a pid -> rank-change map (+up, -down, 0 same, null new).
export default function useRankChanges(top = []) {
  const prevMapRef = useRef(null);
  const [changes, setChanges] = useState({});

  useEffect(() => {
    if (!Array.isArray(top) || top.length === 0) return;
    const prevMap = prevMapRef.current;

    if (prevMap) {
      const nextChanges = {};
      top.forEach((entry) => {
        if (!entry.pid) return;
        const prevRank = prevMap.get(entry.pid);
        nextChanges[entry.pid] = prevRank === undefined ? null : prevRank - entry.rank;
      });
      setChanges(nextChanges);
    }

    const nextMap = new Map();
    top.forEach((entry) => {
      if (entry.pid) nextMap.set(entry.pid, entry.rank);
    });
    prevMapRef.current = nextMap;
  }, [top]);

  return changes;
}
