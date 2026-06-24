/**
 * OpenTDB import service.
 *
 * Fetches multiple-choice questions from the public Open Trivia DB API and
 * imports ONLY questions that satisfy the project rules:
 *   - type === 'multiple'
 *   - non-empty text statement
 *   - exactly 4 options (1 correct + 3 incorrect), all non-empty strings
 * Anything else is discarded.
 *
 * OpenTDB category → our category mapping:
 *   9  General Knowledge  → entretenimiento
 *   17 Science & Nature   → ciencia
 *   21 Sports             → deportes
 *   22 Geography          → geografia
 *   23 History            → historia
 *   25 Art                → arte
 */
import { Question, Category, Difficulty } from '../models/Question';

export interface OpenTDBQuestion {
  category: string;
  type: string;
  difficulty: string;
  question: string;
  correct_answer: string;
  incorrect_answers: string[];
}

export interface OpenTDBResponse {
  response_code: number;
  results: OpenTDBQuestion[];
}

export const CATEGORY_MAP: Record<number, Category> = {
  9: 'entretenimiento',
  17: 'ciencia',
  21: 'deportes',
  22: 'geografia',
  23: 'historia',
  25: 'arte',
};

/** Normalised question ready to persist. */
export interface ParsedQuestion {
  category: Category;
  difficulty: Difficulty;
  text: string;
  options: string[];
  correctIndex: number;
  source: 'opentdb';
  lang: string;
}

export interface ParseResult {
  valid: ParsedQuestion[];
  discarded: number;
  /** Human-readable reason per discarded item. */
  reasons: string[];
}

/** Maps OpenTDB difficulty string to our Difficulty type. */
export function mapDifficulty(d: string): Difficulty {
  if (d === 'easy') return 'easy';
  if (d === 'hard') return 'hard';
  return 'medium';
}

/** Minimal HTML-entity decoder (OpenTDB returns HTML-encoded text). */
export function decodeHtml(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&eacute;/g, 'é')
    .replace(/&rsquo;/g, '’')
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”');
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

/**
 * Pure validation + normalisation. No network, no DB.
 * Keeps ONLY text multiple-choice questions with exactly 4 options.
 * `rng` is injectable for deterministic shuffling in tests.
 */
export function parseOpenTDBQuestions(
  raw: OpenTDBQuestion[],
  category: Category,
  rng: () => number = Math.random
): ParseResult {
  const valid: ParsedQuestion[] = [];
  const reasons: string[] = [];

  for (const q of raw) {
    if (q?.type !== 'multiple') {
      reasons.push(`type!=multiple (${q?.type})`);
      continue;
    }
    if (!isNonEmptyString(q.question)) {
      reasons.push('empty question text');
      continue;
    }
    if (!isNonEmptyString(q.correct_answer)) {
      reasons.push('empty correct_answer');
      continue;
    }
    if (
      !Array.isArray(q.incorrect_answers) ||
      q.incorrect_answers.length !== 3 ||
      !q.incorrect_answers.every(isNonEmptyString)
    ) {
      reasons.push('incorrect_answers != 3 valid options');
      continue;
    }

    const correct = decodeHtml(q.correct_answer.trim());
    const incorrect = q.incorrect_answers.map((o) => decodeHtml(o.trim()));
    const options = [correct, ...incorrect];

    // Shuffle (Fisher–Yates) while tracking the correct option.
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [options[i], options[j]] = [options[j]!, options[i]!];
    }
    const correctIndex = options.indexOf(correct);

    if (options.length !== 4 || correctIndex < 0) {
      reasons.push('post-normalisation option count != 4');
      continue;
    }

    valid.push({
      category,
      difficulty: mapDifficulty(q.difficulty),
      text: decodeHtml(q.question.trim()),
      options,
      correctIndex,
      source: 'opentdb',
      lang: 'en',
    });
  }

  return { valid, discarded: raw.length - valid.length, reasons };
}

/** Fetches raw questions from OpenTDB (network). */
export async function fetchFromOpenTDB(
  categoryId: number,
  amount = 10
): Promise<OpenTDBQuestion[]> {
  const url = `https://opentdb.com/api.php?amount=${amount}&category=${categoryId}&type=multiple`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`OpenTDB HTTP ${res.status}`);
  const data = (await res.json()) as OpenTDBResponse;
  if (data.response_code !== 0) {
    throw new Error(`OpenTDB response_code ${data.response_code}`);
  }
  return data.results;
}

export interface ImportResult {
  imported: number;
  discarded: number;
}

/**
 * Full pipeline: fetch → validate → persist valid questions.
 * Returns counts of imported vs discarded.
 */
export async function importFromOpenTDB(
  categoryId: number,
  amount = 10
): Promise<ImportResult> {
  const category = CATEGORY_MAP[categoryId];
  if (!category) throw new Error(`Unsupported OpenTDB category id ${categoryId}`);

  const raw = await fetchFromOpenTDB(categoryId, amount);
  const { valid, discarded } = parseOpenTDBQuestions(raw, category);

  if (valid.length > 0) {
    await Question.insertMany(valid);
  }
  return { imported: valid.length, discarded };
}
