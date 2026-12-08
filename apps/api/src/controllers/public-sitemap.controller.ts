import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Database } from '@copalibre/persistence';
import type { Kysely } from 'kysely';
import { SecurityPlaneTag } from '../auth/security-plane.js';
import { DATABASE } from '../database.token.js';
import { PublicSitemapCatalogResponse } from '../dto/public-sitemap.dto.js';
import { readSitemapCatalog } from '../public-projections/sitemap-catalog.js';

@ApiTags('Public Projections')
@Controller('public/sitemap-catalog')
export class PublicSitemapController {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  @Get()
  @SecurityPlaneTag('public-read')
  @ApiOperation({
    summary: 'Aggregated public catalog for sitemap.xml generation',
    description:
      'Returns public organizations, aliased clubs, published tournaments, participating tournament clubs, and catalog-level update timestamps.',
  })
  @ApiOkResponse({ type: PublicSitemapCatalogResponse })
  async getCatalog(): Promise<PublicSitemapCatalogResponse> {
    return readSitemapCatalog(this.db);
  }
}
