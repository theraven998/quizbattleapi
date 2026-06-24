/**
 * Rank-based pairwise Elo update for a multiplayer match.
 * For each ordered pair (i, j): S=1 if player i ranks better (lower rank number),
 * S=0.5 if tied, S=0 otherwise. Expected E_i = 1/(1+10^((elo_j-elo_i)/400)).
 * Each player's delta accumulates K*(S - E_i) with K = 32/(n-1) so the total
 * rating swing stays bounded regardless of player count.
 * @param players Array of { userId, rank (1=best), elo (current rating) }
 * @returns Per-player { userId, elo (new, >=0), delta (rounded int) }
 */
export function updateElo(
  players: { userId: string; rank: number; elo: number }[]
): { userId: string; elo: number; delta: number }[] {
  const n = players.length;
  if (n < 2) {
    return players.map((p) => ({ userId: p.userId, elo: p.elo, delta: 0 }));
  }

  const K = 32 / (n - 1);

  return players.map((pi) => {
    let raw = 0;
    for (const pj of players) {
      if (pj === pi) continue;
      const S = pi.rank < pj.rank ? 1 : pi.rank === pj.rank ? 0.5 : 0;
      const E = 1 / (1 + Math.pow(10, (pj.elo - pi.elo) / 400));
      raw += K * (S - E);
    }
    const delta = Math.round(raw);
    return { userId: pi.userId, elo: Math.max(0, pi.elo + delta), delta };
  });
}
