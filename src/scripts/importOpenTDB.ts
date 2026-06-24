/**
 * CLI: import multiple-choice questions from Open Trivia DB into the DB.
 *
 * Usage:
 *   npm run import:opentdb -- <categoryId> [amount]
 *   NODE_ENV=test npm run import:opentdb -- 17 20
 *
 * Supported categoryId values: 9, 17, 21, 22, 23, 25 (see CATEGORY_MAP).
 * Prints how many questions were imported vs discarded.
 */
import '../config/env';
import mongoose from 'mongoose';
import { connectDB } from '../config/db';
import { importFromOpenTDB, CATEGORY_MAP } from '../services/opentdbImport';

async function main(): Promise<void> {
  const categoryId = Number(process.argv[2] ?? 9);
  const amount = Number(process.argv[3] ?? 10);

  if (!CATEGORY_MAP[categoryId]) {
    console.error(`Unsupported categoryId ${categoryId}. Use one of: ${Object.keys(CATEGORY_MAP).join(', ')}`);
    process.exit(1);
  }

  await connectDB();
  console.log(`[import] category ${categoryId} (${CATEGORY_MAP[categoryId]}), amount=${amount}`);

  const { imported, discarded } = await importFromOpenTDB(categoryId, amount);
  console.log(`[import] DONE — imported: ${imported}, discarded: ${discarded}`);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('[import] FAILED:', err instanceof Error ? err.message : err);
  process.exit(1);
});
