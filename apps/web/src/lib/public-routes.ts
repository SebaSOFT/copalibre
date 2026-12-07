import { homePath, type SitemapEntry, type StaticSitemapEntry } from '@copalibre/routing';
import { isValidClubAlias } from './club-url.js';
import { fetchSitemapCatalog } from './public-api-client.js';

export const NON_PRIMARY_LOCALES = ['es', 'fr', 'pt', 'it', 'de', 'ru', 'zh'] as const;

export interface SitemapClubInput {
  readonly alias: string;
  readonly updatedAt?: string;
}

export interface OrgWithTournaments {
  readonly organizationAlias: string;
  readonly updatedAt?: string;
  /** The organization's aliased clubs, each with an organization club page. */
  readonly clubAliases?: readonly string[];
  readonly clubs?: readonly SitemapClubInput[];
  readonly tournaments: readonly {
    readonly alias: string;
    readonly updatedAt?: string;
    readonly clubAliases?: readonly string[];
    readonly clubs?: readonly SitemapClubInput[];
  }[];
}

function normalizeClubs(
  clubs?: readonly SitemapClubInput[],
  clubAliases?: readonly string[],
): readonly SitemapClubInput[] {
  if (clubs !== undefined) return clubs;
  return (clubAliases ?? []).map((alias) => ({ alias }));
}

export function buildStaticSitemapEntries(
  helpRoutes: readonly string[],
): readonly StaticSitemapEntry[] {
  const entries: StaticSitemapEntry[] = NON_PRIMARY_LOCALES.map((locale) => ({
    path: homePath(locale),
    changeFrequency: 'daily',
  }));

  for (const path of helpRoutes) {
    entries.push({ path, changeFrequency: 'weekly' });
  }

  return entries;
}

export function buildSitemapEntries(data: readonly OrgWithTournaments[]): readonly SitemapEntry[] {
  const entries: SitemapEntry[] = [];

  for (const org of data) {
    const orgLastModified = org.updatedAt ? { lastModified: org.updatedAt } : {};
    entries.push({
      input: { organizationAlias: org.organizationAlias },
      changeFrequency: 'daily',
      ...orgLastModified,
    });

    for (const locale of NON_PRIMARY_LOCALES) {
      entries.push({
        input: { organizationAlias: org.organizationAlias, locale },
        changeFrequency: 'daily',
        ...orgLastModified,
      });
    }

    for (const club of normalizeClubs(org.clubs, org.clubAliases)) {
      const clubLastModified = club.updatedAt ? { lastModified: club.updatedAt } : orgLastModified;
      entries.push({
        input: { organizationAlias: org.organizationAlias, clubAlias: club.alias },
        changeFrequency: 'daily',
        ...clubLastModified,
      });
      for (const locale of NON_PRIMARY_LOCALES) {
        entries.push({
          input: { organizationAlias: org.organizationAlias, clubAlias: club.alias, locale },
          changeFrequency: 'daily',
          ...clubLastModified,
        });
      }
    }

    for (const t of org.tournaments) {
      const tournamentLastModified = t.updatedAt ? { lastModified: t.updatedAt } : orgLastModified;
      entries.push({
        input: { organizationAlias: org.organizationAlias, tournamentAlias: t.alias },
        changeFrequency: 'hourly',
        ...tournamentLastModified,
      });

      for (const locale of NON_PRIMARY_LOCALES) {
        entries.push({
          input: { organizationAlias: org.organizationAlias, tournamentAlias: t.alias, locale },
          changeFrequency: 'hourly',
          ...tournamentLastModified,
        });
      }

      // A tournament without clubs has no club index and no club page to advertise.
      const tournamentClubs = normalizeClubs(t.clubs, t.clubAliases);
      if (tournamentClubs.length === 0) continue;

      entries.push({
        input: {
          organizationAlias: org.organizationAlias,
          tournamentAlias: t.alias,
          clubIndex: true,
        },
        changeFrequency: 'daily',
        ...tournamentLastModified,
      });

      for (const locale of NON_PRIMARY_LOCALES) {
        entries.push({
          input: {
            organizationAlias: org.organizationAlias,
            tournamentAlias: t.alias,
            clubIndex: true,
            locale,
          },
          changeFrequency: 'daily',
          ...tournamentLastModified,
        });
      }

      for (const club of tournamentClubs) {
        const clubLastModified = club.updatedAt
          ? { lastModified: club.updatedAt }
          : tournamentLastModified;
        entries.push({
          input: {
            organizationAlias: org.organizationAlias,
            tournamentAlias: t.alias,
            clubAlias: club.alias,
          },
          changeFrequency: 'daily',
          ...clubLastModified,
        });

        for (const locale of NON_PRIMARY_LOCALES) {
          entries.push({
            input: {
              organizationAlias: org.organizationAlias,
              tournamentAlias: t.alias,
              clubAlias: club.alias,
              locale,
            },
            changeFrequency: 'daily',
            ...clubLastModified,
          });
        }
      }
    }
  }

  return entries;
}

/** Concurrent work over `items`, with at most `limit` calls in flight; results keep the input order. */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  mapper: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await mapper(items[index] as T);
    }
  });
  await Promise.all(workers);
  return results;
}

export interface PublicSitemapCatalogResult {
  readonly entries: readonly SitemapEntry[];
  readonly lastModified?: string;
}

export async function fetchPublicSitemapCatalog(): Promise<PublicSitemapCatalogResult> {
  const catalog = await fetchSitemapCatalog();
  if (!catalog) {
    return { entries: [] };
  }

  const orgData: OrgWithTournaments[] = catalog.organizations.map((org) => ({
    organizationAlias: org.organizationAlias,
    updatedAt: org.updatedAt,
    clubs: org.clubs.filter((club) => isValidClubAlias(club.alias)),
    tournaments: org.tournaments.map((t) => ({
      alias: t.alias,
      updatedAt: t.updatedAt,
      clubs: t.clubs.filter((club) => isValidClubAlias(club.alias)),
    })),
  }));

  return {
    entries: buildSitemapEntries(orgData),
    ...(catalog.lastModified ? { lastModified: catalog.lastModified } : {}),
  };
}

export async function fetchPublicSitemapRoutes(): Promise<readonly SitemapEntry[]> {
  const catalog = await fetchPublicSitemapCatalog();
  return catalog.entries;
}

/** Public canonical routes fallback/fixture for static testing. */
export const PUBLIC_ROUTES: readonly SitemapEntry[] = buildSitemapEntries([
  {
    organizationAlias: 'liga-mendocina',
    tournaments: [{ alias: 'apertura-2026' }],
  },
]);
