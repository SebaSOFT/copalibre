import type { IntlShape } from 'react-intl';
import { messages } from '../i18n/messages.en.js';
import { formatWinConditionSummary } from './win-condition-editor.js';
import type { WinConditionEditorLabels } from '../components/ui/molecules/win-condition-editor.js';
import type { TableLayoutsEditorLabels } from '../components/ui/molecules/table-layouts-editor.js';

export function winConditionEditorLabels(intl: IntlShape): WinConditionEditorLabels {
  return {
    summaryHeading: intl.formatMessage(messages.winConditionSummaryHeading),
    matchSectionHeading: intl.formatMessage(messages.winConditionMatchSection),
    modeLabel: intl.formatMessage(messages.winConditionModeLabel),
    modeFullTimeLabel: intl.formatMessage(messages.winConditionModeFullTime),
    modeTargetLabel: intl.formatMessage(messages.winConditionModeTarget),
    unitLabel: intl.formatMessage(messages.winConditionUnitLabel),
    targetLabel: intl.formatMessage(messages.winConditionTargetLabel),
    marginLabel: intl.formatMessage(messages.winConditionMarginLabel),
    segmentsSectionHeading: intl.formatMessage(messages.winConditionSegmentsSection),
    addSegmentLabel: intl.formatMessage(messages.winConditionAddSegment),
    removeSegmentLabel: intl.formatMessage(messages.winConditionRemoveSegment),
    segmentNameLabel: intl.formatMessage(messages.winConditionSegmentNameLabel),
    segmentTargetLabel: intl.formatMessage(messages.winConditionSegmentTargetLabel),
    segmentMarginLabel: intl.formatMessage(messages.winConditionSegmentMarginLabel),
    tiebreakAtLabel: intl.formatMessage(messages.winConditionTiebreakAtLabel),
    tiebreakTargetLabel: intl.formatMessage(messages.winConditionTiebreakTargetLabel),
    tiebreakMarginLabel: intl.formatMessage(messages.winConditionTiebreakMarginLabel),
    customScriptNotice: intl.formatMessage(messages.winConditionCustomScriptNotice),
    replaceWithGuidedLabel: intl.formatMessage(messages.winConditionReplaceWithGuided),
  };
}

export function winConditionEditorConfig(intl: IntlShape): {
  readonly labels: WinConditionEditorLabels;
  readonly formatSummary: (script: unknown) => string;
} {
  return {
    labels: winConditionEditorLabels(intl),
    formatSummary: (script) => formatWinConditionSummary(intl, script),
  };
}

export function tableLayoutsEditorLabels(intl: IntlShape): TableLayoutsEditorLabels {
  return {
    emptyHeading: intl.formatMessage(messages.tableLayoutsEmptyHeading),
    emptyDescription: intl.formatMessage(messages.tableLayoutsEmptyDescription),
    enableTableLabel: intl.formatMessage(messages.tableLayoutsEnableTable),
    columnsSummary: (count, columns) =>
      intl.formatMessage(messages.tableLayoutsColumnsSummary, { count, columns }),
    moveUpLabel: intl.formatMessage(messages.tableLayoutsMoveUp),
    moveDownLabel: intl.formatMessage(messages.tableLayoutsMoveDown),
    defaultSortColumnLabel: intl.formatMessage(messages.tableLayoutsDefaultSortColumn),
    defaultSortDirectionLabel: intl.formatMessage(messages.tableLayoutsDefaultSortDirection),
    sortDescLabel: intl.formatMessage(messages.tableLayoutsSortDesc),
    sortAscLabel: intl.formatMessage(messages.tableLayoutsSortAsc),
    disabledBadgeLabel: intl.formatMessage(messages.tableLayoutsDisabledBadge),
  };
}

export function tableLayoutsEditorConfig(intl: IntlShape): {
  readonly locale: string;
  readonly labels: TableLayoutsEditorLabels;
} {
  return {
    locale: intl.locale,
    labels: tableLayoutsEditorLabels(intl),
  };
}
