import { expect, test } from './csp-guard.js';

// Every control-panel route's helpPath must resolve to a
// page describing that screen, including platform administration (whose
// route previously declared an empty helpPath and was invisible to the
// existing link check).
const CONTROL_HELP_PATHS = [
  'preferences',
  'clubs',
  'resources',
  'schedule',
  'tournament-authoring',
  'registration-review',
  'person-profile',
  'report-review',
  'standings',
  'seeding',
  'roles-permissions',
  'match-console',
  'load-match-data',
  'zone-groups',
  'promotion-plan',
  'platform-administration',
] as const;

for (const [label, slice] of [
  ['core management', CONTROL_HELP_PATHS.slice(0, 8)],
  ['competition and administration', CONTROL_HELP_PATHS.slice(8)],
] as const) {
  test(`control-panel ${label} help pages resolve and render declared roles`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    for (const helpPath of slice) {
      await test.step(`/help/control/${helpPath}/`, async () => {
        const response = await page.goto(`/help/control/${helpPath}/`);
        expect(response?.ok()).toBe(true);
        await expect.soft(page.getByRole('heading', { level: 1 }).first()).toBeVisible();

        if (helpPath === 'platform-administration') {
          await expect
            .soft(page.getByRole('heading', { name: 'Platform administration' }))
            .toBeVisible();
          const main = page.locator('main');
          await expect.soft(main.getByText('For roles:')).toBeVisible();
          await expect.soft(main.getByText('Super-admin', { exact: true })).toBeVisible();
        } else if (helpPath === 'roles-permissions') {
          const main = page.locator('main');
          await expect.soft(main.getByText('For roles:')).toBeVisible();
          await expect.soft(main.getByText('Admin', { exact: true })).toBeVisible();
          await expect.soft(main.getByText('Broadcaster', { exact: true })).toHaveCount(0);
        }
      });
    }

    expect(pageErrors).toEqual([]);
  });
}

test('the series and schedule pages are reachable and render in a non-English locale', async ({
  page,
}) => {
  await test.step('/es/help/control/series/', async () => {
    const seriesResponse = await page.goto('/es/help/control/series/');
    expect(seriesResponse?.ok()).toBe(true);
    await expect
      .soft(page.getByRole('heading', { name: 'Series de varios partidos' }))
      .toBeVisible();
    await expect.soft(page.getByText('Para roles:')).toBeVisible();
  });

  await test.step('/es/help/control/schedule/', async () => {
    const scheduleResponse = await page.goto('/es/help/control/schedule/');
    expect(scheduleResponse?.ok()).toBe(true);
    await expect.soft(page.getByRole('heading', { name: 'Horarios', level: 1 })).toBeVisible();
    await expect.soft(page.getByRole('heading', { name: /Grano de partido/i })).toBeVisible();
  });
});
