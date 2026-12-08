import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PublicSitemapClubResponse {
  @ApiProperty({ example: 'club-hispano' })
  alias!: string;

  @ApiProperty({ example: '2026-08-01T12:00:00.000Z' })
  updatedAt!: string;
}

export class PublicSitemapTournamentResponse {
  @ApiProperty({ example: 'apertura-2026' })
  alias!: string;

  @ApiProperty({ example: '2026-08-01T12:00:00.000Z' })
  updatedAt!: string;

  @ApiProperty({ type: [PublicSitemapClubResponse] })
  clubs!: PublicSitemapClubResponse[];
}

export class PublicSitemapOrganizationResponse {
  @ApiProperty({ example: 'liga-mendocina' })
  organizationAlias!: string;

  @ApiProperty({ example: '2026-08-01T12:00:00.000Z' })
  updatedAt!: string;

  @ApiProperty({ type: [PublicSitemapClubResponse] })
  clubs!: PublicSitemapClubResponse[];

  @ApiProperty({ type: [PublicSitemapTournamentResponse] })
  tournaments!: PublicSitemapTournamentResponse[];
}

export class PublicSitemapCatalogResponse {
  @ApiPropertyOptional({
    example: '2026-08-01T12:00:00.000Z',
    description: 'Latest catalog-level update timestamp across all listed entities.',
  })
  lastModified?: string;

  @ApiProperty({ type: [PublicSitemapOrganizationResponse] })
  organizations!: PublicSitemapOrganizationResponse[];
}
