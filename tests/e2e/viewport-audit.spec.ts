import { test, expect, Page } from '@playwright/test';
import { demoPassword } from './credentials';

/**
 * F-10 - AC-105. No horizontal overflow at 375px, 768px or 1280px.
 *
 * The contract calls TEST-105 a manual audit, and the part that needs eyes
 * still is: overlapping text and unreadable spacing are judgements no
 * assertion makes. Horizontal overflow is not one of those. It is one number
 * per page, it is what the criterion actually forbids, and measuring it here
 * means a layout that regresses is caught on the pull request rather than on
 * the day someone opens the application on a phone.
 *
 * This suite also writes the screenshots filed as evidence, so the pictures in
 * the report and the assertion that passed come from the same run.
 *
 * It signs in as the seeded reviewer, who can reach every screen: the claim
 * list, the create form, the review queue with rows in it, a claim detail page
 * and the analytics dashboard.
 */

const WIDTHS = [
  { label: '375', width: 375, height: 812 },
  { label: '768', width: 768, height: 1024 },
  { label: '1280', width: 1280, height: 800 },
];

const EVIDENCE_DIR = 'docs/evidence/ac-105';

async function signIn(page: Page) {
  await page.goto('/login');
  await page.fill('input[type="email"]', 'carol.rev@test.com');
  await page.fill('input[type="password"]', demoPassword());
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/(requests|reviewer)/);
}

/** The width of the document against the width of the window. Anything above
 *  zero is a page the user has to scroll sideways to read. */
async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const d = document.documentElement;
    return d.scrollWidth - d.clientWidth;
  });
}

for (const vp of WIDTHS) {
  test.describe(`AC-105 at ${vp.width}px`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test(`TEST-105 (${vp.label}): every screen fits the viewport`, async ({ page }) => {
      await signIn(page);

      const screens: { name: string; url: string }[] = [
        { name: 'claim_list', url: '/requests' },
        { name: 'create_claim', url: '/requests/new' },
        { name: 'review_queue', url: '/reviewer/dashboard' },
        { name: 'analytics', url: '/reports' },
      ];

      // The detail page needs a claim that exists, so it is read off the queue
      // rather than hard coded: the seed is reset between environments and an
      // id from one database is a 404 in the next.
      await page.goto('/reviewer/dashboard');
      // The queue is fetched after the first paint. Counting before it answers
      // finds nothing and skips the detail page without failing, which is how
      // the first run of this suite captured every screen except that one.
      await page.waitForLoadState('networkidle');
      const firstClaim = page.locator('a[href^="/requests/"]').first();
      if ((await firstClaim.count()) > 0) {
        const href = await firstClaim.getAttribute('href');
        if (href && href !== '/requests/new') {
          screens.push({ name: 'claim_detail', url: href });
        }
      }

      for (const screen of screens) {
        await page.goto(screen.url);
        await page.waitForLoadState('networkidle');

        const overflow = await horizontalOverflow(page);
        expect(
          overflow,
          `${screen.name} at ${vp.width}px overflows horizontally by ${overflow}px`
        ).toBeLessThanOrEqual(0);

        await page.screenshot({
          path: `${EVIDENCE_DIR}/EVID_F10_AC105_${screen.name}_${vp.label}.png`,
          fullPage: true,
        });
      }
    });
  });
}
