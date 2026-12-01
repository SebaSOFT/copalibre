import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from './csp-guard.js';

const css = readFileSync('packages/design-tokens/generated/copalibre.css', 'utf8');
// The stylesheet is split into ordered slices; joined in name order they are its rules, as the facade imports them.
const controlCss = readdirSync('apps/web/src/styles/control')
  .filter((name) => name.endsWith('.css'))
  .sort()
  .map((name) => readFileSync(`apps/web/src/styles/control/${name}`, 'utf8'))
  .join('');

test('CSS hover fills, surface alternation, card headers, and longhand chamfer fallbacks', async ({
  page,
}) => {
  await test.step('calibrated hover fills are not brightened again by the generic button rule', async () => {
    await page.setContent(
      '<button class="cl-btn cl-btn--primary">Primary</button><button class="cl-btn cl-btn--secondary">Secondary</button><div id="expected"></div>',
    );
    await page.addStyleTag({ content: css });
    for (const [variant, role] of [
      ['primary', 'primary-hover'],
      ['secondary', 'surface-hover'],
    ]) {
      const expected = await page.locator('#expected').evaluate((element, token) => {
        (element as HTMLElement).style.background = `var(--cl-${token})`;
        return getComputedStyle(element).backgroundColor;
      }, role);
      const button = page.locator(`.cl-btn--${variant}`);
      await button.hover();
      await expect.soft(button).toHaveCSS('background-color', expected);
      await expect.soft(button).toHaveCSS('filter', 'none');
    }
  });

  await test.step('content alternates through wrappers and chrome stays lifted at every depth', async () => {
    await page.setContent('<main></main>');
    await page.addStyleTag({ content: css });
    const levels = await page.evaluate(() => {
      const main = document.querySelector('main');
      if (!main) throw new Error('Missing test surface');
      const probe = document.createElement('div');
      main.append(probe);
      const color = (role: string) => {
        probe.style.background = `var(--cl-${role})`;
        return getComputedStyle(probe).backgroundColor;
      };
      const expected = {
        base: color('surface-base'),
        panel: color('surface-panel'),
        chrome: color('surface-chrome'),
      };
      return ['cl-band', 'cl-band--base'].map((bandClass) => {
        const band = document.createElement('section');
        band.className = bandClass;
        main.append(band);
        let parent: HTMLElement = band;
        const values = [];
        for (let depth = 0; depth < 8; depth += 1) {
          const wrapper = document.createElement('div');
          const card = document.createElement('section');
          card.className = depth % 2 === 0 ? 'cl-card' : 'cl-well';
          const header = document.createElement('header');
          header.className = 'cl-card__header';
          header.textContent = 'Header';
          card.append(header);
          wrapper.append(card);
          parent.append(wrapper);
          values.push({
            background: getComputedStyle(card).backgroundColor,
            chrome: getComputedStyle(header).backgroundColor,
            border: getComputedStyle(header).borderTopWidth,
          });
          parent = card;
        }
        return { values, expected };
      });
    });
    for (const [band, { values, expected }] of levels.entries()) {
      for (const [depth, value] of values.entries()) {
        expect
          .soft(value.background)
          .toBe((depth + band) % 2 === 0 ? expected.base : expected.panel);
        expect.soft(value.chrome).toBe(expected.chrome);
        expect.soft(value.border).toBe('1px');
      }
    }
  });

  await test.step('card header strip reaches card edge and nested header stays inside padding', async () => {
    await page.setContent(
      `<main style="width: 480px"><div class="cl-control-screen"><section class="cl-card cl-card--live cl-chamfer cl-chamfer--control">
        <header class="cl-card__header"><h3 class="cl-card__title">Title</h3></header>
        <div class="cl-card__content">Body</div>
      </section></div></main>`,
    );
    await page.addStyleTag({ content: css });
    await page.addStyleTag({ content: controlCss });
    const geometry = await page.locator('.cl-card').evaluate((card) => {
      const header = card.querySelector('.cl-card__header') as HTMLElement;
      const title = card.querySelector('.cl-card__title') as HTMLElement;
      const body = card.querySelector('.cl-card__content') as HTMLElement;
      const box = card.getBoundingClientRect();
      const strip = header.getBoundingClientRect();
      const rail = parseFloat(getComputedStyle(card).borderLeftWidth);
      const style = getComputedStyle(header);
      return {
        left: strip.left - box.left,
        top: strip.top - box.top,
        right: box.right - strip.right,
        rail,
        titleToBody: title.getBoundingClientRect().left - body.getBoundingClientRect().left,
        titleInset:
          title.getBoundingClientRect().top - strip.top - parseFloat(style.borderTopWidth),
        paddings: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft],
        cut: style.borderTopRightRadius,
      };
    });
    expect.soft(geometry.left).toBe(geometry.rail);
    expect.soft(geometry.top).toBe(0);
    expect.soft(geometry.right).toBe(0);
    expect.soft(geometry.titleToBody).toBe(0);
    expect.soft(geometry.titleInset).toBe(16);
    expect.soft(geometry.paddings).toEqual(['16px', '16px', '16px', '16px']);
    expect.soft(geometry.cut).not.toBe('0px');

    await page.setContent(
      `<main style="width: 480px"><section class="cl-card">
        <p>Lead</p>
        <header class="cl-card__header">Header</header>
      </section></main>`,
    );
    await page.addStyleTag({ content: css });
    const offset = await page.locator('.cl-card').evaluate((card) => {
      const strip = (card.querySelector('.cl-card__header') as HTMLElement).getBoundingClientRect();
      return card.getBoundingClientRect().right - strip.right;
    });
    expect.soft(offset).toBe(17);
  });

  await test.step('single chamfers and badge reset unused corners in the longhand-only tier', async () => {
    await page.setContent(
      '<div class="cl-chamfer-tr">Single</div><span class="cl-badge cl-chamfer">LIVE</span>',
    );
    await page.addStyleTag({
      content: css.replaceAll(
        '@supports (corner-shape: bevel) {',
        '@supports (unsupported-property: never) {',
      ),
    });
    const corners = await page.locator('.cl-chamfer-tr, .cl-badge').evaluateAll((elements) =>
      elements.map((element) => {
        const style = getComputedStyle(element);
        return [
          style.borderTopLeftRadius,
          style.borderTopRightRadius,
          style.borderBottomRightRadius,
          style.borderBottomLeftRadius,
        ];
      }),
    );
    expect.soft(corners).toEqual([
      ['0px', '14px', '0px', '0px'],
      ['14px', '0px', '0px', '14px'],
    ]);
  });
});

test('ControlApp font fallbacks, script subsets, hydration, and production preview 404s', async ({
  page,
  request,
}) => {
  await test.step('an English page omits Cyrillic/CJK fonts and hydrates without bundling errors', async () => {
    const requestedFontFiles: string[] = [];
    const errors: string[] = [];
    page.on('request', (req) => {
      if (req.resourceType() === 'font') requestedFontFiles.push(req.url());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await page.goto('/control/login');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByLabel('Correo electrónico', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Contraseña', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();

    await page.waitForFunction(() =>
      [...document.fonts].some((face) => face.family === 'Barlow' && face.status === 'loaded'),
    );
    await page.evaluate(() => document.fonts.ready);

    const fileNames = requestedFontFiles.map((url) => new URL(url).pathname.split('/').pop() ?? '');
    expect.soft(fileNames.length).toBeGreaterThan(0);
    expect.soft(fileNames.filter((name) => /-latin-/.test(name)).length).toBeGreaterThan(0);
    expect
      .soft(fileNames.filter((name) => /-(cyrillic|greek)(-ext)?-|noto-sans-sc-\d+-/.test(name)))
      .toEqual([]);
    expect
      .soft(errors.filter((text) => /node:/i.test(text) || /externalized/i.test(text)))
      .toEqual([]);
  });

  await test.step('Cyrillic and Chinese script fallbacks measure differently from system face', async () => {
    const measurements = await page.evaluate(async () => {
      const samples = [
        {
          language: 'ru',
          family: 'Roboto Condensed Variable',
          weight: 700,
          text: 'ФИНАЛЬНЫЙ МАТЧ МЕЖДУНАРОДНОГО ТУРНИРА',
        },
        {
          language: 'zh',
          family: 'Noto Sans SC Variable',
          weight: 700,
          text: '国际锦标赛 INTERNATIONAL 2026',
        },
      ];
      const results = [];

      for (const sample of samples) {
        const probe = document.createElement('h1');
        probe.lang = sample.language;
        probe.textContent = sample.text;
        probe.style.cssText =
          'position:fixed;left:-10000px;top:0;display:inline-block;white-space:nowrap;margin:0;font-size:48px;font-weight:700;font-family:var(--cl-font-display);';
        document.body.append(probe);

        const fontFaces = await document.fonts.load(
          `${sample.weight} 48px "${sample.family}"`,
          sample.text,
        );
        await document.fonts.ready;
        const tracking = getComputedStyle(probe).getPropertyValue('--cl-tracking-wide').trim();
        probe.style.letterSpacing = 'normal';
        const stackWidth = probe.getBoundingClientRect().width;
        probe.style.fontFamily = 'system-ui, sans-serif';
        const systemWidth = probe.getBoundingClientRect().width;
        const faceLoaded = fontFaces.some(
          (face) => face.family.replaceAll(/["']/g, '') === sample.family,
        );

        results.push({ language: sample.language, stackWidth, systemWidth, tracking, faceLoaded });
        probe.remove();
      }

      return results;
    });

    expect.soft(measurements).toHaveLength(2);
    for (const measurement of measurements) {
      expect.soft(measurement.faceLoaded).toBe(true);
      expect.soft(Math.abs(measurement.stackWidth - measurement.systemWidth)).toBeGreaterThan(0.5);
    }
    expect
      .soft(measurements.find((measurement) => measurement.language === 'zh')?.tracking)
      .toBe('normal');
  });

  await test.step('preview identifiers are unknown paths in the production server', async () => {
    for (const id of ['result-legend', 'score-ticker', 'not-a-component']) {
      const response = await request.get(`/__preview/${id}?locale=es`);
      expect.soft(response.status()).toBe(404);
      expect.soft(await response.text()).not.toContain('data-preview=');
    }
  });
});

test('blocked font delivery preserves readable labels and focus at the zoom floor', async ({
  page,
}) => {
  await page.route(/\.woff2?(?:\?|$)/, (route) => route.abort());
  await page.setViewportSize({ width: 188, height: 900 });
  await page.goto('/control/login');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByLabel('Correo electrónico', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Contraseña', { exact: true })).toBeVisible();
  const input = page.getByLabel('Correo electrónico', { exact: true });
  await input.focus();
  await expect(input).toBeFocused();
  expect(await input.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe('none');
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
  // No delivered face loaded; the metric-matched fallbacks are local system faces, and loading
  // them is what keeps the labels readable here.
  expect(
    await page.evaluate(
      () =>
        [...document.fonts].filter(
          (font) =>
            font.status === 'loaded' && !font.family.replace(/["']/g, '').endsWith(' Fallback'),
        ).length,
    ),
  ).toBe(0);
});
