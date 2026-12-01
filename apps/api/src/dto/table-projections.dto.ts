import { ApiExtraModels, ApiProperty, ApiPropertyOptional, getSchemaPath } from '@nestjs/swagger';
import type { LocalizedLabel } from '@copalibre/domain';
import { localizedLabelOneOf } from './stage.dto.js';

/** Wire DTOs are camelCase, per the naming-conventions casing rule. */

export class TableCellResponse {
  @ApiPropertyOptional({
    oneOf: [{ type: 'number' }, { type: 'string' }, { type: 'boolean' }],
    description: 'Absent when the underlying figure has no value yet',
  })
  raw?: number | string | boolean;

  @ApiProperty({ description: 'Column-format-rendered text, e.g. "2.50", "4/5", "35%"' })
  formatted!: string;

  @ApiPropertyOptional({ description: 'Present only for a `composite` column source' })
  numerator?: number;

  @ApiPropertyOptional({ description: 'Present only for a `composite` column source' })
  denominator?: number;
}

@ApiExtraModels(TableCellResponse)
export class TableRowResponse {
  @ApiProperty({ format: 'uuid' })
  actorId!: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Present at team/entrant granularity' })
  entrantId?: string;

  @ApiProperty({
    description:
      "The row's own headline identity — a team row's own name, or a person row's own name — regardless of which column code the discipline chose for its display column",
  })
  actorName!: string;

  @ApiPropertyOptional({
    description:
      "Resolved name of the row's affiliated entrant: its own identity for a team row, or the club it played for on a person row",
  })
  entrantName?: string;

  @ApiPropertyOptional({ description: 'Tournament-scoped entrant abbreviation, when resolved' })
  entrantAbbreviation?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'The entrant club, when one is resolved' })
  clubId?: string;

  @ApiPropertyOptional({ description: "The entrant club's alias, when one is resolved" })
  clubAlias?: string;

  @ApiPropertyOptional({ description: "The entrant club's uploaded emblem, when one is present" })
  emblemObjectId?: string;

  @ApiPropertyOptional({
    description: 'ISO 3166-1 alpha-2 nationality code, present only at person granularity',
  })
  nationality?: string;

  @ApiPropertyOptional({
    oneOf: [{ type: 'number' }, { type: 'string' }],
    description:
      'Shirt number from the person’s most recent finalized match roster in the tournament, when recorded',
  })
  shirtNumber?: number | string;

  @ApiPropertyOptional({ description: 'The person requested to be hidden from public pages' })
  hiddenAtRequest?: boolean;

  @ApiPropertyOptional({ description: 'A public player profile may be linked from this row' })
  publicProfileAvailable?: boolean;

  @ApiProperty({ description: '1-based; rows sharing a rank were not separated by `defaultSort`' })
  rank!: number;

  @ApiProperty({ description: 'True when another row holds the same rank' })
  sharedRank!: boolean;

  @ApiPropertyOptional({
    description:
      'Code of the sort column that put this row below the row above, when the two compare equal on ' +
      'the leading sort column. Absent on the first row, when the leading column separates them, and ' +
      'when they share a rank.',
  })
  separatedFromAboveBy?: string;

  @ApiPropertyOptional({
    description: 'Destination zone from the saved promotion band this entrant qualifies for',
  })
  promotionBandLabel?: string;

  @ApiPropertyOptional({
    description: 'Zero-based position used to give each configured promotion band a visual rail',
  })
  promotionBandIndex?: number;

  @ApiPropertyOptional({ description: '1-based seed position in the saved promotion plan' })
  promotionSeed?: number;

  @ApiProperty({
    description: 'One cell per declared column, keyed by column code',
    type: 'object',
    additionalProperties: { $ref: getSchemaPath(TableCellResponse) },
  })
  cells!: Record<string, TableCellResponse>;
}

/**
 * One ranked block of a stage's table — a group, or the whole stage when it has
 * none. A reader finds each block's leader at `rows[0]` without knowing the
 * stage's format.
 */
export class TableProjectionSegmentResponse {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Absent when the segment covers a stage that has no groups',
  })
  groupId?: string;

  @ApiPropertyOptional({ description: 'The group\u2019s own name, e.g. "Group A"' })
  groupName?: string;

  @ApiPropertyOptional({
    description:
      'The zone this group belongs to; absent for a stage that has only its implicit zone',
  })
  zoneName?: string;

  @ApiProperty({ type: TableRowResponse, isArray: true })
  rows!: TableRowResponse[];
}

export class TableColumnResponse {
  @ApiProperty()
  code!: string;

  @ApiProperty({ oneOf: localizedLabelOneOf })
  header!: string | LocalizedLabel;

  @ApiPropertyOptional({ oneOf: localizedLabelOneOf })
  shortHeader?: string | LocalizedLabel;

  @ApiPropertyOptional({
    oneOf: localizedLabelOneOf,
    description:
      'The full wording behind an abbreviated header, from the discipline descriptor’s own statistic labels',
  })
  description?: string | LocalizedLabel;

  @ApiPropertyOptional({ description: 'Displayed text when the numeric value is exactly zero' })
  zeroDisplay?: string;

  @ApiProperty({ enum: ['text', 'number', 'decimal-1', 'decimal-2', 'percentage', 'fraction'] })
  format!: string;
}

export class TableLayoutSummaryResponse {
  @ApiProperty()
  code!: string;

  @ApiProperty({
    enum: ['group-phase', 'match-roster', 'player-ranking', 'team-ranking', 'schedule-timeframe'],
  })
  target!: string;

  @ApiProperty({ oneOf: localizedLabelOneOf })
  label!: string | LocalizedLabel;

  @ApiProperty({ enum: ['person', 'player', 'team', 'club', 'official', 'venue'] })
  entityGranularity!: string;
}

export class TableSortRuleResponse {
  @ApiProperty()
  columnCode!: string;

  @ApiProperty({ enum: ['asc', 'desc'] })
  direction!: string;
}

export class TablePromotionBandResponse {
  @ApiProperty({ description: 'Destination zone name configured in the promotion plan' })
  label!: string;

  @ApiPropertyOptional({
    description: 'Source zone whose entrants are shown in this table, when named',
  })
  sourceZoneName?: string;

  @ApiProperty({ description: 'Zero-based position used to give each band a visual rail' })
  index!: number;

  @ApiProperty({ description: 'First seed position in this band, inclusive' })
  firstSeed!: number;

  @ApiProperty({ description: 'Last seed position in this band, inclusive' })
  lastSeed!: number;
}

export class TableLayoutListResponse {
  @ApiProperty({ type: TableLayoutSummaryResponse, isArray: true })
  layouts!: TableLayoutSummaryResponse[];
}

export class TableProjectionResponse {
  @ApiProperty()
  layoutCode!: string;

  @ApiProperty({
    enum: ['group-phase', 'match-roster', 'player-ranking', 'team-ranking', 'schedule-timeframe'],
  })
  target!: string;

  @ApiProperty({ oneOf: localizedLabelOneOf })
  label!: string | LocalizedLabel;

  @ApiProperty({ type: TableColumnResponse, isArray: true })
  columns!: TableColumnResponse[];

  @ApiProperty({
    type: TableSortRuleResponse,
    isArray: true,
    description:
      'The layout’s declared ranking order — a client scaling a chart against "the primary metric" reads its first entry',
  })
  defaultSort!: TableSortRuleResponse[];

  @ApiProperty({ type: TableRowResponse, isArray: true })
  rows!: TableRowResponse[];

  @ApiProperty({
    description:
      'Freshest `statistic-totals` projection version among this scope’s matches; 0 when none has been folded yet',
  })
  projectionVersion!: number;

  @ApiPropertyOptional({
    type: TableProjectionSegmentResponse,
    isArray: true,
    description:
      'Stage-scoped reads only: the same figures split into one ranked block per group, or a single block when the stage has no groups',
  })
  segments?: TableProjectionSegmentResponse[];

  @ApiPropertyOptional({
    description:
      'Whether a team-granularity, stage-scoped column counts one result per series or one per ' +
      'played match. Absent for a tournament-scoped or non-team layout, or a stage declaring no ' +
      'series at all.',
    enum: ['series', 'match'],
  })
  grain?: 'series' | 'match';

  @ApiPropertyOptional({
    description:
      'The `code` of this layout’s column whose value is a `count`-aggregated statistic — the one ' +
      'column `grain` changes the unit of. Present only alongside `grain`.',
  })
  countColumnCode?: string;

  @ApiPropertyOptional({
    type: TablePromotionBandResponse,
    isArray: true,
    description: 'Configured promotion bands for a stage-scoped public standings projection',
  })
  promotionBands?: TablePromotionBandResponse[];
}
