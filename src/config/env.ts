import dotenv from 'dotenv';

// Load NODE_ENV-specific file first (.env.production / .env.test),
// then fall back to base .env for any vars not set by the specific file.
const nodeEnv = process.env['NODE_ENV'];
if (nodeEnv) {
  dotenv.config({ path: `.env.${nodeEnv}` });
}
dotenv.config(); // base .env (does not override already-set vars)

console.log(`[env] loaded for NODE_ENV=${nodeEnv ?? 'development (.env)'}`);
