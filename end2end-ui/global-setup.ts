import { chromium } from 'playwright/test';
import { attemptLogin } from './support/auth';

/**
 * Global readiness gate — runs ONCE before any spec.
 *
 * Ported from leartech-auth-admin-ui, where this shape was earned by a real
 * flake: on a fresh preview/staging the auth stack warms asynchronously — the
 * seed Job that creates the test user, and Hydra itself, can lag the first
 * login by a minute or more. That made whichever login-heavy spec happened to
 * run FIRST burn through its per-test retries and fail with an opaque timeout,
 * while later specs passed once the stack had warmed. A pure ordering flake
 * that reddened the gate for no reason (worse on the slower in-cluster
 * swiftshader browser).
 *
 * Waiting here, on a budget DECOUPLED from the per-test timeout, removes the
 * race for the whole suite: retry a full login until it succeeds, then let the
 * specs run against a warm stack. If it never comes up, fail the run early
 * with one clear message instead of N opaque per-spec failures.
 *
 * No auth stack (PR preview deploys only this chart; or local dev) → the specs
 * that need it self-skip, so there's nothing to gate. Return immediately.
 */
async function globalSetup(): Promise<void> {
  const baseURL = process.env['STAGING_URL'];
  if (!baseURL) {
    return;
  }

  const budgetMs = 180_000;
  const start = Date.now();
  const browser = await chromium.launch();

  try {
    let attempt = 0;
    while (Date.now() - start <= budgetMs) {
      attempt++;
      const page = await browser.newPage({ baseURL });
      const ok = await attemptLogin(page);
      await page.close().catch(() => undefined);

      if (ok) {
        console.log(
          `[global-setup] auth stack ready after ${attempt} attempt(s), ${Date.now() - start}ms`,
        );
        return;
      }
      await new Promise((r) => setTimeout(r, 5_000));
    }

    throw new Error(
      `[global-setup] auth stack (seed / Hydra) not ready after ${attempt} attempts / ` +
        `${budgetMs}ms against ${baseURL}. Check the auth-service and hydra pods, and that ` +
        `end2end/01-register-oauth-client.sh registered this app's redirect_uri.`,
    );
  } finally {
    await browser.close();
  }
}

export default globalSetup;
