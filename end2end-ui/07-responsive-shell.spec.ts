import { test, expect } from 'playwright/test';

/**
 * Responsive-shell spec — runs everywhere (no Hydra needed).
 *
 * Every leartech front end must be genuinely usable on a phone, because
 * every leartech front end ships as a phone app (Capacitor, see
 * hub/shared-rules/frontend-standard.md § Step 8). That makes the
 * responsive bar a quality gate, not a nice-to-have.
 *
 * This asserts the signed-OUT landing across breakpoints, which is what a
 * PR preview can reach — preview namespaces deploy only this chart, no
 * Hydra. The signed-IN rail-vs-bottom-bar swap is asserted structurally in
 * src/app/app.component.spec.ts (unit), where the layout service can be
 * driven directly, and end-to-end by 08-responsive-nav in staging.
 *
 * The defect this exists to catch: leartech-auth-admin-ui does
 * `.side { display: none }` below 820px with NO replacement, leaving the
 * user stranded with no navigation at all. Never again, and never silently.
 */

const VIEWPORTS = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'laptop', width: 1280, height: 800 },
  { name: 'desktop', width: 1600, height: 900 },
];

test.describe('responsive shell', () => {
  for (const vp of VIEWPORTS) {
    test(`landing renders without horizontal overflow at ${vp.name} (${vp.width}px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/', { waitUntil: 'networkidle', timeout: 20_000 });

      await expect(page.getByTestId('landing-page')).toBeVisible({ timeout: 10_000 });

      // The page body must never scroll horizontally. A few px of rounding
      // slack; anything more is a real overflow.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(
        overflow,
        `body scrolls horizontally by ${overflow}px at ${vp.width}px. Likely cause: a fixed width or a table without .lt-tscroll. Fix in the offending feature component, or in leartech-ui's shell styles if it's the chrome.`,
      ).toBeLessThanOrEqual(2);
    });
  }

  test('sign-in button meets the 48px minimum touch target on a phone', async ({ page }) => {
    // Apple HIG says 44pt, Material says 48dp — take the larger. A control
    // that reads fine on a desktop is often 32px tall and unusable on glass.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'networkidle', timeout: 20_000 });

    const signIn = page.getByTestId('sign-in-button');
    await expect(signIn).toBeVisible({ timeout: 10_000 });

    const box = await signIn.boundingBox();
    expect(box, 'sign-in button has no layout box').not.toBeNull();
    expect(
      box!.height,
      `sign-in button is ${box!.height}px tall; the minimum touch target is 48px. Fix --lt-touch or the .big rule in leartech-ui's shell styles.`,
    ).toBeGreaterThanOrEqual(48);
  });

  test('landing is reachable and readable in dark mode', async ({ page }) => {
    // The design system ships a dark palette via prefers-color-scheme. A
    // phone in dark mode is the default, not an edge case — if the tokens
    // are wrong the landing goes black-on-black and this catches it.
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'networkidle', timeout: 20_000 });

    await expect(page.getByTestId('landing-page')).toBeVisible({ timeout: 10_000 });

    const { bg, fg } = await page.evaluate(() => {
      const s = getComputedStyle(document.body);
      return { bg: s.backgroundColor, fg: s.color };
    });
    expect(bg, 'body background did not switch under prefers-color-scheme: dark').not.toBe(
      'rgb(246, 247, 249)',
    );
    expect(fg, 'text colour must differ from the background in dark mode').not.toBe(bg);
  });
});
