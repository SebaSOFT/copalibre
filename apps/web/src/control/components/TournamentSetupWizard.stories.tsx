import type { Meta, StoryObj } from '@storybook/react-vite';
import { TournamentSetupWizard } from './TournamentSetupWizard.js';
import { discipline } from './screen-story-fixtures.js';
import type { HookScriptVocabulary } from '../lib/api-client.js';
import {
  disciplineWithDoubleElimination,
  disciplineWithRulesetFields,
  sampleProfiles,
} from './tournament-setup/tournament-setup-story-fixtures.js';

const meta = {
  title: 'Admin/Screens/TournamentSetupWizard',
  component: TournamentSetupWizard,
  args: {
    disciplines: [disciplineWithDoubleElimination],
    profiles: sampleProfiles,
  },
} satisfies Meta<typeof TournamentSetupWizard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loaded: Story = {};
export const Empty: Story = { args: { disciplines: [], profiles: [] } };

export const MinorsChoiceUnanswered: Story = {
  args: { initialState: { step: 'identity' } },
};

export const MinorsChoiceAnsweredNo: Story = {
  args: { initialState: { step: 'identity', includesMinors: false } },
};

export const StructureSingleElimination: Story = {
  args: {
    initialState: {
      step: 'structure-and-rules',
      capacity: 16,
      stages: [{ number: 1, name: 'Elimination Stage', format: 'single-elimination' }],
    },
  },
};

export const StructureDoubleElimination: Story = {
  args: {
    initialState: {
      step: 'structure-and-rules',
      capacity: 16,
      stages: [{ number: 1, name: 'Double Bracket', format: 'double-elimination' }],
    },
  },
};

export const StructureRoundRobin: Story = {
  args: {
    initialState: {
      step: 'structure-and-rules',
      capacity: 16,
      stages: [{ number: 1, name: 'Group Stage', format: 'round-robin' }],
    },
  },
};

export const StructureIllustrativeCount: Story = {
  args: {
    initialState: {
      step: 'structure-and-rules',
      capacity: undefined,
      stages: [{ number: 1, name: 'Playoffs', format: 'single-elimination' }],
    },
  },
};

export const StructureWithRulesetFields: Story = {
  args: {
    disciplines: [disciplineWithRulesetFields],
    initialState: {
      step: 'structure-and-rules',
      descriptorId: disciplineWithRulesetFields.descriptorId,
      descriptorVersion: disciplineWithRulesetFields.version,
      capacity: 16,
    },
  },
};

export const StructureWithoutRulesetFields: Story = {
  args: {
    disciplines: [discipline],
    profiles: [],
    initialState: {
      step: 'structure-and-rules',
      descriptorId: discipline.descriptorId,
      descriptorVersion: discipline.version,
    },
  },
};

export const StructureWithGivenWhenThenRules: Story = {
  args: {
    initialState: {
      step: 'structure-and-rules',
      customRuleEnabled: true,
      customRules: [
        {
          hook: 'event.recorded',
          conditions: [
            { type: 'condition-one', values: {}, options: {} },
            { type: 'condition-two', values: {}, options: {} },
          ],
          actions: [
            { type: 'action-one', values: {}, options: {} },
            { type: 'action-two', values: {}, options: {} },
          ],
        },
      ],
    },
  },
  render: function Render(args) {
    const vocabulary: HookScriptVocabulary = {
      hooks: ['event.recorded'],
      entries: [
        {
          kind: 'condition',
          type: 'condition-one',
          description: 'The recorded event is a score',
          phraseTemplate: 'The recorded event is a score',
        },
        {
          kind: 'condition',
          type: 'condition-two',
          description: 'The recorded event is in the final segment',
          phraseTemplate: 'The recorded event is in the final segment',
        },
        {
          kind: 'action',
          type: 'action-one',
          description: 'Send a notification',
          phraseTemplate: 'Send a notification',
        },
        {
          kind: 'action',
          type: 'action-two',
          description: 'Write an audit record',
          phraseTemplate: 'Write an audit record',
        },
      ],
    };
    return <TournamentSetupWizard {...args} vocabulary={vocabulary} />;
  },
};

export const RegistrationAndReview: Story = {
  args: {
    disciplines: [disciplineWithRulesetFields],
    initialState: {
      step: 'registration-and-review',
      name: 'Panamericano Clubes 2026',
      alias: 'panamericano-clubes-2026',
      capacity: 16,
      region: 'Cuyo',
      includesMinors: false,
      publicRegistration: true,
      requiresCheckIn: true,
      stages: [{ number: 1, name: 'Grupos', format: 'round-robin' }],
    },
  },
};
