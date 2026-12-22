import { expect, type Page } from 'playwright/test';

/**
 * Shared sign-in helpers for end2end-ui specs.
 *
 * Ported from leartech-auth-admin-ui's end2end-ui/support/auth.ts, which
 * earned this shape the hard way (see global-setup.ts for the race it
 * absorbs). Every leartech front end should carry the same one — a spec
 * that hand-rolls its own login is how the retry/readiness handling drifts.
 *
 * These target the `<lt-shell>` contract from @mikelear/leartech-ui, so
 * they work unchanged in any app built to hub/shared-rules/frontend-standard.md:
 *
 *   [data-testid="sign-in-button"]      the landing's sign-in CTA
 *   [data-testid="authenticated-page"]  the signed-in shell
 *   [data-testid="landing-page"]        the signed-out landing
 *
 * The login FORM locators are auth-ui's, not ours — we never implement
 * /login (see hub/shared-rules/ui-auth-setup-guide.md).
 */

export const TEST_EMAIL = process.env['USER_EMAIL'] || 'test@leartech.com';
export const TEST_PASSWORD = process.env['USER_PASSWORD'] || 'Test123!';

/**
 * ONE login attempt. Returns true if it reached an authenticated (post-login)
 * URL; false on any failure — most commonly the credential submit not
 * redirecting because the auth stack (the seed Job, or Hydra) isn't warm yet
 * on a fresh preview/staging.
 *
 * Never throws, so both the per-test helper and the global readiness gate can
 * retry it cleanly.
 */
export async function attemptLogin(
  page: Page,
  email = TEST_EMAIL,
  password = TEST_PASSWORD,
): Promise<boolean> {
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 20_000 });
    if ((await page.locator('[data-testid="authenticated-page"]').count()) > 0) {
      return true;
    }

    const signIn = page.getByTestId('sign-in-button');
    await signIn.waitFor({ state: 'visible', timeout: 15_000 });
    await signIn.click();

    const emailField = page.locator('input[type="email"], input[name="email"]').first();
    await emailField.waitFor({ state: 'visible', timeout: 15_000 });
    await emailField.fill(email);
    await page.locator('input[type="password"]').first().fill(password);
    await page
      .locator('button[type="submit"], button:has-text("Login"), button:has-text("Sign in")')
      .first()
      .click();

    await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 15_000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Sign in and assert we landed in the authenticated shell.
 *
 * The readiness race is absorbed once by global-setup.ts, so by the time a
 * spec calls this the stack is warm and the first attempt should succeed.
 * The retries are belt-and-braces for a transient blip.
 *
 * Throws with a message that names the likely cause and fix file — an opaque
 * timeout here costs whoever picks up the red build an hour.
 */
export async function signIn(page: Page, email = TEST_EMAIL): Promise<void> {
  const attempts = 3;
  let ok = false;
  for (let attempt = 1; attempt <= attempts && !ok; attempt++) {
    ok = await attemptLogin(page, email);
    if (!ok && attempt < attempts) {
      await page.waitForTimeout(3_000);
    }
  }

  if (!ok) {
    throw new Error(
      `login did not complete after ${attempts} attempts.\n` +
        `Likely causes:\n` +
        `  1. auth stack not ready (seed Job / Hydra still warming)\n` +
        `  2. this app's /auth/callback is not a registered redirect_uri on the\n` +
        `     frontend-services OAuth2Client. Fix: end2end/01-register-oauth-client.sh\n` +
        `  3. Hydra urls.login not pointing at leartech-auth-ui.\n` +
        `     Fix: preview/helmfile.yaml.gotmpl (see hub/shared-rules/ui-auth-setup-guide.md § Step 5)`,
    );
  }

  await expect(
    page.locator('[data-testid="authenticated-page"]'),
    'shell did not switch out of the signed-out landing after login',
  ).toBeVisible({ timeout: 15_000 });
}

/** True when this run has a deployed target at all (preview or staging). */
export function hasDeployedTarget(): boolean {
  return Boolean(process.env['STAGING_URL'] || process.env['PREVIEW_URL']);
}

/**
 * True when a full auth stack (Hydra + auth-service + auth-ui) is reachable.
 *
 * BOTH preview and staging now qualify: `preview/helmfile.yaml.gotmpl` brings
 * up a per-PR stack (ui-auth-setup-guide § Step 2), so login specs run on
 * every PR rather than only against staging. Before that landed this was
 * `STAGING_URL` only, and the whole auth surface went untested per-PR.
 */
export function hasAuthStack(): boolean {
  return hasDeployedTarget();
}

/**
 * True only on staging — where the peer services (rust/go/dotnet templates)
 * are actually deployed. Previews bring up this app + the auth stack, not the
 * fleet, so fleet-status specs still gate on this.
 */
export function hasPeerServices(): boolean {
  return Boolean(process.env['STAGING_URL']);
}

/**
 * The base URL this run targets. Same precedence as playwright.config.ts.
 *
 * Use this over reading STAGING_URL directly — a spec that now also runs in a
 * preview would do `new URL(undefined)` and throw.
 */
export function targetOrigin(): string {
  return process.env['STAGING_URL'] || process.env['PREVIEW_URL'] || 'http://localhost:4200';
}

/**
 * True when running against staging rather than a PR preview.
 *
 * Needed because the two register OAuth clients by different mechanisms:
 * preview uses `end2end/00-register-oauth-client.sh` (which registers
 * post_logout_redirect_uris), staging uses setup-auth.sh (which does not yet).
 */
export function isStaging(): boolean {
  return Boolean(process.env['STAGING_URL']);
}
