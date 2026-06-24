/**
 * Loads generated trivia questions (JSON) into the `questions` collection.
 *
 * Reads every *.json file under data/generated/, each an array of:
 *   { category, difficulty, text, options[4], correctIndex }
 * Validates strictly, dedupes by normalised text (within batch + against DB),
 * inserts valid ones with source='ai', lang='es', then prints the running total.
 *
 * Usage: npm run load:questions
 */
import '../config/env';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { connectDB } from '../config/db';
import { Question, CATEGORY_VALUES, Category, Difficulty } from '../models/Question';

const DIFFS: Difficulty[] = ['easy', 'medium', 'hard'];
const DATA_DIR = path.resolve(__dirname, '../../data/generated');

interface RawQ {
  category?: string;
  difficulty?: string;
  text?: string;
  options?: unknown;
  correctIndex?: unknown;
}

function norm(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function validate(q: RawQ): { ok: true; doc: Record<string, unknown> } | { ok: false; reason: string } {
  if (!q || typeof q.text !== 'string' || q.text.trim().length < 8) return { ok: false, reason: 'text invalid' };
  if (!CATEGORY_VALUES.includes(q.category as Category)) return { ok: false, reason: `bad category ${q.category}` };
  if (!DIFFS.includes(q.difficulty as Difficulty)) return { ok: false, reason: `bad difficulty ${q.difficulty}` };
  if (!Array.isArray(q.options) || q.options.length !== 4) return { ok: false, reason: 'options != 4' };
  const opts = q.options.map((o) => (typeof o === 'string' ? o.trim() : ''));
  if (opts.some((o) => o.length === 0)) return { ok: false, reason: 'empty option' };
  if (new Set(opts.map((o) => o.toLowerCase())).size !== 4) return { ok: false, reason: 'duplicate option' };
  const ci = q.correctIndex;
  if (typeof ci !== 'number' || !Number.isInteger(ci) || ci < 0 || ci > 3) return { ok: false, reason: 'bad correctIndex' };
  return {
    ok: true,
    doc: {
      category: q.category,
      difficulty: q.difficulty,
      text: q.text.trim(),
      options: opts,
      correctIndex: ci,
      source: 'ai',
      lang: 'es',
    },
  };
}

async function main(): Promise<void> {
  await connectDB();

  if (!fs.existsSync(DATA_DIR)) {
    console.error(`No existe ${DATA_DIR} — generá los JSON primero.`);
    process.exit(1);
  }
  const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith('.json'));
  console.log(`[load] archivos: ${files.length} -> ${files.join(', ')}`);

  // Existing dedupe keys from DB
  const existing = await Question.find({}, { text: 1 }).lean();
  const seen = new Set(existing.map((e) => norm(e.text)));
  console.log(`[load] ya en DB: ${existing.length} preguntas`);

  const toInsert: Record<string, unknown>[] = [];
  let invalid = 0;
  let dupes = 0;
  const reasons: Record<string, number> = {};

  for (const f of files) {
    let arr: RawQ[];
    try {
      arr = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));
    } catch {
      console.warn(`[load] ${f}: JSON inválido, saltado`);
      continue;
    }
    if (!Array.isArray(arr)) {
      console.warn(`[load] ${f}: no es array, saltado`);
      continue;
    }
    let fileOk = 0;
    for (const q of arr) {
      const v = validate(q);
      if (!v.ok) {
        invalid++;
        reasons[v.reason] = (reasons[v.reason] ?? 0) + 1;
        continue;
      }
      const key = norm(v.doc.text as string);
      if (seen.has(key)) {
        dupes++;
        continue;
      }
      seen.add(key);
      toInsert.push(v.doc);
      fileOk++;
    }
    console.log(`[load] ${f}: ${arr.length} leídas, ${fileOk} nuevas válidas`);
  }

  if (toInsert.length > 0) {
    await Question.insertMany(toInsert, { ordered: false });
  }

  const total = await Question.countDocuments();
  const byCat = await Question.aggregate([
    { $group: { _id: '$category', n: { $sum: 1 } } },
    { $sort: { n: -1 } },
  ]);

  console.log('────────────────────────────────────────');
  console.log(`[load] insertadas: ${toInsert.length}`);
  console.log(`[load] inválidas: ${invalid} ${JSON.stringify(reasons)}`);
  console.log(`[load] duplicadas: ${dupes}`);
  console.log(`[load] TOTAL en questions: ${total}`);
  console.log(`[load] por categoria: ${JSON.stringify(byCat)}`);
  console.log(total >= 700 ? '[load] ✅ META ALCANZADA (>=700)' : `[load] ⚠️ faltan ${700 - total}`);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('[load] FAILED:', err instanceof Error ? err.message : err);
  process.exit(1);
});
