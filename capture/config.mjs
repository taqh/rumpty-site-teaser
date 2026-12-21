// Where the capture script looks for things. Override any of these with environment variables.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

/** A Chromium or Chrome binary. Leave unset to use Playwright's own (`npx playwright install chromium`). */
export const CHROME_PATH = process.env.CHROME_PATH || undefined;
/** The site's production build (`pnpm build && pnpm start -p 3100` in moonlight-ng/rumpty). */
export const SITE_URL = process.env.SITE_URL || 'http://localhost:3100';
/** Where captures are written. Copy what you need into ../public afterwards. */
export const OUT_DIR = process.env.OUT_DIR || path.join(here, 'output');

export const launchArgs = { executablePath: CHROME_PATH, args: ['--no-sandbox', '--headless=new', '--disable-gpu'] };
