import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTRAST_GATES, contrastRatio, resolveSemantic } from '@copalibre/design-tokens';

const here = dirname(fileURLToPath(import.meta.url));
const read = (path: string) => readFileSync(join(here, path), 'utf8');

/**
 * The design-tokens contrast check proves a pair of tokens. These rules are
 * what binds a surface to that pair, so a rule drifting back to a colour that
 * fails AA is caught here.
 */
describe('status text uses the token pairs the contrast check covers', () => {
  it('prints context rail labels in the secondary text colour', () => {
    const rule = /\.cl-context-rail-header__metadata \{[^}]*\}/.exec(
      read('control/02-shell-and-templates.css'),
    )?.[0];
    expect(rule).toContain('color: var(--cl-text-secondary);');
  });

  it('prints the in-progress badge in the secondary text colour', () => {
    const source = read('../components/ui/organisms/TournamentCard.astro');
    const rule = /\.cl-badge-in-progress,\s*\.cl-badge-featured \{[^}]*\}/.exec(source)?.[0];
    expect(rule).toContain('color: var(--cl-text-secondary);');
  });

  it('renders the TV live badge in Signal Cyan on the opaque raised cyan-well surface with AA contrast', () => {
    const rule = /\.tv-scorebug__badge--live \{[^}]*\}/.exec(
      read('tv-broadcast/01-score-bug.css'),
    )?.[0];
    expect(rule).toContain('background: var(--cl-surface-raised);');
    expect(rule).toContain('border-color: var(--cl-state-live);');
    expect(rule).toContain('color: var(--cl-state-live);');
    expect(
      contrastRatio(resolveSemantic('state-live'), resolveSemantic('surface-raised')),
    ).toBeGreaterThanOrEqual(CONTRAST_GATES.normalText);
  });

  it('renders the TV final badge in Confirm Green on the opaque elevated surface with AA contrast', () => {
    const rule = /\.tv-scorebug__badge--final \{[^}]*\}/.exec(
      read('tv-broadcast/01-score-bug.css'),
    )?.[0];
    expect(rule).toContain('background: var(--tv-bg-elevated);');
    expect(rule).toContain('border-color: var(--cl-state-positive);');
    expect(rule).toContain('color: var(--cl-state-positive);');
    expect(
      contrastRatio(resolveSemantic('state-positive'), resolveSemantic('surface-chrome')),
    ).toBeGreaterThanOrEqual(CONTRAST_GATES.normalText);
  });

  it('keeps --tv-live-red out of every TV broadcast stylesheet', () => {
    const tvCssDir = join(here, 'tv-broadcast');
    for (const file of readdirSync(tvCssDir).filter((name) => name.endsWith('.css'))) {
      expect(readFileSync(join(tvCssDir, file), 'utf8')).not.toContain('--tv-live-red');
    }
  });
});
