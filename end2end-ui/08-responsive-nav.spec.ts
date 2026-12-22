import { test, expect } from 'playwright/test';
import { hasAuthStack, signIn } from './support/auth';

/**
 * Responsive-navigation spec — STAGING-ONLY (needs a real session).
 *
 * Proves the signed-in shell swaps navigation form rather than hiding it:
 *
 *   <840px   bottom tab bar   (thumb reach; Material 3 mandates it for compact)
 *   >=840px  rail             (always visible)
 *
 * 840px is M3's normative "expanded" threshold. Note Angular CDK's
 * `Breakpoints` constants disagree (they're Material 2 vintage, 600/960/
 * 1280/1920) — the shell deliberately doesn't use them.
 *
 * The failure this guards: navigation vanishing on a phone. That's live
 * today in leartech-auth-admin-ui, and it's the single defect the shell
 * was extracted to stop propagating.
 */
test.describe('responsive navigation', () => {
  test.beforeEach(() => {
    if (!hasAuthStack()) {
      test.skip(true, 'needs a real signed-in session (Hydra + auth-ui) — staging-only');
    }
  });

  test('shows a rail and no bottom bar on a laptop', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page);

    await expect(page.getByTestId('app-sidebar')).toBeVisible();
    await expect(page.locator('[data-testid="app-bottombar"]')).toHaveCount(0);
  });

  test('swaps the rail for a bottom tab bar on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);

    // Structural removal, not CSS hiding — a hidden-but-present rail would
    // give screen-reader users two identical menus.
    await expect(
      page.locator('[data-testid="app-sidebar"]'),
      'the rail must be REMOVED on a phone, not hidden — @if, never display:none',
    ).toHaveCount(0);
    await expect(
      page.getByTestId('app-bottombar'),
      'no bottom bar on a phone: navigation has vanished. This is the leartech-auth-admin-ui defect (.side{display:none} with no replacement).',
    ).toBeVisible();
  });

  test('navigation is never absent at any width', async ({ page }) => {
    await signIn(page);

    for (const width of [360, 390, 600, 768, 839, 840, 900, 1200, 1600]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(150);

      const rail = await page.locator('[data-testid="app-sidebar"]').count();
      const bottom = await page.locator('[data-testid="app-bottombar"]').count();

      expect(
        rail + bottom,
        `at ${width}px the shell rendered ${rail} rails and ${bottom} bottom bars — exactly one navigation surface must exist at every width`,
      ).toBe(1);
    }
  });

  test('nav test ids are stable across the breakpoint', async ({ page }) => {
    // The rail's links and the bottom bar's tabs share data-testids on
    // purpose — only one is ever in the DOM, so a spec should not have to
    // know the viewport to find a destination.
    await signIn(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.getByTestId('nav-fleet-status')).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    await expect(page.getByTestId('nav-fleet-status')).toBeVisible();
  });

  test('a bottom-bar tab routes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);

    await page.getByTestId('nav-token-claims').click();
    await expect(page).toHaveURL(/token-claims/, { timeout: 10_000 });
    await expect(page.getByTestId('token-payload')).toBeVisible({ timeout: 10_000 });
  });
});
