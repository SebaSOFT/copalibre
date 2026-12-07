import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath, URL } from 'node:url';

const VIRTUAL_MODULE_ID = 'virtual:copalibre-help-routes';
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`;
const DOC_EXTENSION = /\.(?:md|mdx)$/i;

/**
 * Scans Starlight's `src/content/docs` tree and maps every Markdown/MDX document
 * to its canonical trailing-slash route, plus `/help/api-reference/`.
 */
export function collectHelpRoutes(docsRootDir) {
  const routes = new Set(['/help/api-reference/']);

  const walk = (dir) => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (!entry.isFile() || !DOC_EXTENSION.test(entry.name)) continue;
      const rel = relative(docsRootDir, fullPath).split(sep).join('/');
      const withoutExt = rel.replace(DOC_EXTENSION, '');
      const normalized = withoutExt.endsWith('/index')
        ? withoutExt.slice(0, -'/index'.length)
        : withoutExt === 'index'
          ? ''
          : withoutExt;
      const route = normalized === '' ? '/' : `/${normalized}/`;
      if (route.includes('/help/')) {
        routes.add(route);
      }
    }
  };

  walk(docsRootDir);
  return Array.from(routes).sort();
}

export default function helpSitemapManifest() {
  return {
    name: 'copalibre-help-sitemap-manifest',
    hooks: {
      'astro:config:setup': ({ config, updateConfig }) => {
        const docsRootDir = fileURLToPath(new URL('./src/content/docs', config.root));
        updateConfig({
          vite: {
            plugins: [
              {
                name: 'copalibre-help-sitemap-manifest-vite',
                resolveId(id) {
                  if (id === VIRTUAL_MODULE_ID) return RESOLVED_VIRTUAL_MODULE_ID;
                  return undefined;
                },
                load(id) {
                  if (id !== RESOLVED_VIRTUAL_MODULE_ID) return undefined;
                  const routes = collectHelpRoutes(docsRootDir);
                  return `export const HELP_SITEMAP_ROUTES = ${JSON.stringify(routes)};`;
                },
              },
            ],
          },
        });
      },
    },
  };
}
