/**
 * Calculate score for a correct answer.
 * @param msRemaining  Milliseconds left when answer was submitted
 * @param msTotal      Total time allowed per question (timePerQ)
 * @returns Score 0..1000, clamped >=0
 */
export function calcScore(msRemaining: number, msTotal: number): number {
  const raw = Math.round(1000 * (msRemaining / msTotal));
  return Math.max(0, raw);
}
