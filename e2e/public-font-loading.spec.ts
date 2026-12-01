import type { Page } from '@playwright/test';
import { PERFORMANCE_ROUTES } from '../scripts/lighthouse/budgets.mjs';
import { startPerformanceFixtureApi } from '../scripts/lighthouse/performance-fixture-api.mjs';
import { expect, test } from './fixtures.js';

/**
 * How the public pages load their fonts on a phone.
 *
 * Every brand face swaps in after the first paint. The text that paints first
 * is set in a fallback face sized to the brand face's metrics, so the swap
 * moves nothing; the heading's face is requested with the document; and the
 * interface's own marks are drawn as icons, so a Spanish page downloads no
 * fallback font for a script it does not show.
 *
 * The pages and their data are the ones the performance budgets measure, served
 * by the same fixture API.
 */

const PHONE = { width: 412, height: 823 };
const HEADING_FACE = /barlow-condensed-latin-700-normal\.[^/]+\.woff2$/;
const FALLBACK_SCRIPT_FACES = /\/(noto-sans-sc|roboto|roboto-condensed)-[^/]*\.woff2$/;
/** The Latin faces a public page adds after its first paint: all but its text and heading faces. */
const DEFERRED_LATIN_FACES =
  /\/(barlow-latin-(500|600|700)|barlow-condensed-latin-(400|500|600)|jetbrains-mono-latin)-[^/]*\.woff2$/;

let fixture: Awaited<ReturnType<typeof startPerformanceFixtureApi>> | undefined;

test.beforeAll(async ({ workerPort }) => {
  fixture = await startPerformanceFixtureApi({ port: workerPort });
});

test.afterAll(async () => {
  await fixture?.close();
});

interface RecordedShift {
  readonly value: number;
  readonly sources: readonly string[];
}

/** Records every layout shift from navigation start, naming each shifted node. */
async function recordLayoutShifts(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const shifts: { value: number; sources: string[] }[] = [];
    (window as unknown as { __layoutShifts: typeof shifts }).__layoutShifts = shifts;
    const describe = (node: Node | null): string => {
      if (!(node instanceof Element)) return node?.nodeName ?? 'unknown';
      const inMain = node.closest('main') !== null;
      return `${inMain ? 'main>' : ''}${node.localName}.${String(node.className)}`;
    };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as {
        value: number;
        hadRecentInput: boolean;
        sources?: { node: Node | null }[];
      }[]) {
        if (entry.hadRecentInput) continue;
        shifts.push({
          value: entry.value,
          sources: (entry.sources ?? []).map((source) => describe(source.node)),
        });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

/** Waits until the stylesheet a public page adds after its first paint has loaded, and its faces. */
async function deferredFacesLoaded(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    [...document.styleSheets].some((sheet) => sheet.href?.includes('fonts-deferred')),
  );
  await page.evaluate(() => document.fonts.ready);
}

/*
  A fast machine has the fonts before the first paint and would hide the swap.
  Holding every font file back (delayed, never refused) makes the page paint in
  its fallback faces first and swap the brand faces in afterwards, as a slow
  phone does.
*/
async function delayFonts(page: Page): Promise<void> {
  await page.route(/\.woff2?(\?|$)/, async (route) => {
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 1200));
    await route.continue();
  });
}

/**
 * Whether the machine has a face the fallbacks stand on: Arial or a face with its metrics. Phones
 * and desktops have one (Roboto on Android, Arial elsewhere) and CI's browser dependencies install
 * Liberation Sans; a bare Linux box may have none, and then the fallback faces cannot apply.
 */
async function hasMetricCompatibleFace(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    const probe = new FontFace(
      'cl-local-probe',
      "local('Arial'), local('ArialMT'), local('Liberation Sans'), local('LiberationSans-Regular'), local('Arimo'), local('Roboto'), local('Roboto-Regular')",
    );
    return probe.load().then(
      () => true,
      () => false,
    );
  });
}

test.describe('public fonts on a phone', () => {
  test('a font swap moves none of the page content across performance routes', async ({ page }) => {
    await page.goto('about:blank');
    test.skip(
      !process.env.CI && !(await hasMetricCompatibleFace(page)),
      'No Arial, Liberation Sans, Arimo or Roboto installed (CI installs Liberation Sans).',
    );
    await page.setViewportSize(PHONE);
    await recordLayoutShifts(page);
    await delayFonts(page);

    for (const route of PERFORMANCE_ROUTES) {
      await test.step(route, async () => {
        await page.evaluate(() => {
          (window as unknown as { __layoutShifts: unknown[] }).__layoutShifts = [];
        });
        await page.goto(route);
        await page.waitForLoadState('load');
        await deferredFacesLoaded(page);
        // Let the frame after the swap be laid out and reported.
        await page.evaluate(
          () =>
            new Promise((resolveFrame) =>
              requestAnimationFrame(() => setTimeout(resolveFrame, 100)),
            ),
        );
        expect
          .soft(await page.evaluate(() => document.fonts.check('700 16px "Barlow Condensed"')))
          .toBe(true);

        const shifts = await page.evaluate(
          () => (window as unknown as { __layoutShifts: RecordedShift[] }).__layoutShifts,
        );
        const content = shifts.filter((shift) =>
          shift.sources.some((source) => source.startsWith('main>')),
        );
        for (const shift of content) {
          expect.soft(shift.value, JSON.stringify(shifts)).toBeLessThanOrEqual(0.01);
        }
      });
    }
  });

  test('heading face requests once, excludes fallback scripts, and defers Latin faces across performance routes', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    const fonts: string[] = [];
    page.on('request', (request) => {
      if (request.resourceType() === 'font') fonts.push(new URL(request.url()).pathname);
    });

    for (const route of PERFORMANCE_ROUTES) {
      await test.step(route, async () => {
        fonts.length = 0;
        await page.goto(route);
        await page.waitForLoadState('load');
        await deferredFacesLoaded(page);

        expect.soft(fonts.filter((path) => HEADING_FACE.test(path))).toHaveLength(1);
        expect.soft(fonts.filter((path) => FALLBACK_SCRIPT_FACES.test(path))).toEqual([]);

        const timing = await page.evaluate(() => ({
          paint:
            performance.getEntriesByName('first-paint')[0]?.startTime ?? Number.POSITIVE_INFINITY,
          fonts: performance
            .getEntriesByType('resource')
            .filter((entry) => /\.woff2$/.test(new URL(entry.name).pathname))
            .map((entry) => ({ path: new URL(entry.name).pathname, start: entry.startTime })),
        }));
        const deferred = timing.fonts.filter((font) => DEFERRED_LATIN_FACES.test(font.path));
        expect.soft(deferred.length).toBeGreaterThan(0);
        for (const font of deferred) {
          expect
            .soft(font.start, `${font.path} before the first paint`)
            .toBeGreaterThanOrEqual(timing.paint);
        }
      });
    }
  });
});
