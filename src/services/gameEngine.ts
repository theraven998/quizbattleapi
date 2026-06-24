/**
 * Pure trivia game engine — base logic for a 2-player (or more) match.
 *
 * Transport-agnostic and DB-agnostic: it holds the canonical rules for
 * starting a match, recording answers, scoring, advancing turns, finishing
 * and producing the final ranking. The socket layer and tests both drive it.
 *
 * Scoring (base, no timer): each correct answer is worth POINTS_PER_CORRECT.
 */
export const POINTS_PER_CORRECT = 100;

export interface EngineQuestion {
  text: string;
  options: string[];
  correctIndex: number;
}

export interface EnginePlayer {
  userId: string;
  username: string;
  score: number;
  correct: number;
}

export type GameStatus = 'lobby' | 'playing' | 'finished';

export interface RevealScore {
  userId: string;
  username: string;
  delta: number;
  correct: boolean;
  score: number;
}

export interface RankingEntry {
  rank: number;
  userId: string;
  username: string;
  score: number;
  correct: number;
}

export class GameEngine {
  readonly players: EnginePlayer[];
  readonly questions: EngineQuestion[];
  currentIndex = 0;
  status: GameStatus = 'lobby';

  /** Answers for the current question: userId -> chosen optionIndex. */
  private answers = new Map<string, number>();

  constructor(
    questions: EngineQuestion[],
    players: Array<{ userId: string; username: string }>,
    opts: { solo?: boolean } = {}
  ) {
    if (questions.length === 0) throw new Error('A match needs at least 1 question');
    const minPlayers = opts.solo ? 1 : 2;
    if (players.length < minPlayers) throw new Error(`A match needs at least ${minPlayers} player(s)`);
    this.questions = questions;
    this.players = players.map((p) => ({
      userId: p.userId,
      username: p.username,
      score: 0,
      correct: 0,
    }));
  }

  start(): void {
    if (this.status !== 'lobby') throw new Error('Game already started');
    this.status = 'playing';
    this.currentIndex = 0;
    this.answers.clear();
  }

  get currentQuestion(): EngineQuestion {
    const q = this.questions[this.currentIndex];
    if (!q) throw new Error('No current question');
    return q;
  }

  /** Records a player's answer for the current question. Returns acceptance. */
  submitAnswer(userId: string, optionIndex: number): boolean {
    if (this.status !== 'playing') return false;
    if (!this.players.some((p) => p.userId === userId)) return false;
    if (this.answers.has(userId)) return false; // one answer per question
    this.answers.set(userId, optionIndex);
    return true;
  }

  allAnswered(): boolean {
    return this.answers.size >= this.players.length;
  }

  /**
   * Scores the current question, applies points, then advances. When the last
   * question is revealed the match transitions to 'finished'.
   */
  reveal(): { scores: RevealScore[]; finished: boolean } {
    if (this.status !== 'playing') throw new Error('Game is not playing');
    const q = this.currentQuestion;

    const scores: RevealScore[] = this.players.map((p) => {
      const ans = this.answers.get(p.userId);
      const correct = ans === q.correctIndex;
      const delta = correct ? POINTS_PER_CORRECT : 0;
      if (correct) {
        p.score += delta;
        p.correct += 1;
      }
      return { userId: p.userId, username: p.username, delta, correct, score: p.score };
    });

    const finished = this.currentIndex >= this.questions.length - 1;
    if (finished) {
      this.status = 'finished';
    } else {
      this.currentIndex += 1;
      this.answers.clear();
    }
    return { scores, finished };
  }

  /** Final ranking ordered by score desc (ties broken by correct count). */
  getRanking(): RankingEntry[] {
    return [...this.players]
      .sort((a, b) => b.score - a.score || b.correct - a.correct)
      .map((p, i) => ({
        rank: i + 1,
        userId: p.userId,
        username: p.username,
        score: p.score,
        correct: p.correct,
      }));
  }
}
