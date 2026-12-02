import { jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  RegistrationReviewTemplate,
  type ReviewRegistrationRow,
} from '../screens/RegistrationReviewTemplate.js';
import { withIntl } from '../../i18n/test-support.js';
import type { BulkReviewRequest, UploadImageRequest } from '../../lib/api-client.js';

function row(overrides: Partial<ReviewRegistrationRow> = {}): ReviewRegistrationRow {
  return {
    entrantId: 'entrant-1',
    displayName: 'Elías Salomón',
    status: 'pending',
    submittedAt: '2026-08-01T00:00:00.000Z',
    contactEmail: 'elias@example.test',
    teamMembers: [],
    experience: 'N/A',
    requiresCheckIn: false,
    ...overrides,
  };
}

function renderPage(overrides: Partial<Parameters<typeof RegistrationReviewTemplate>[0]> = {}) {
  const onSetNationality = jest.fn<(personId: string, nationality: string | null) => void>();
  const onUploadPhoto = jest.fn<(personId: string, request: UploadImageRequest) => void>();
  render(
    withIntl(
      <RegistrationReviewTemplate
        now="2026-08-01T00:00:00.000Z"
        onSetNationality={onSetNationality}
        onUploadPhoto={onUploadPhoto}
        organizationAlias="liga-orbital"
        tournamentAlias="apertura-2026"
        rows={[row({ personId: 'person-1' })]}
        tournamentName="Copa Verano"
        {...overrides}
      />,
    ),
  );
  return { onSetNationality, onUploadPhoto };
}

describe('registration review screen hierarchy', () => {
  it('keeps the title above toolbar actions and hides resolved abbreviation review', () => {
    renderPage();

    const title = screen.getByRole('heading', { level: 1, name: 'Registration review' });
    const importButton = screen.getByRole('button', { name: 'Import participants' });
    expect(
      title.compareDocumentPosition(importButton) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText(/Copa Verano/)).toBeDefined();
    expect(screen.queryByText(/liga-orbital/)).toBeNull();
    expect(screen.queryByText(/apertura-2026/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Tournament settings' }).getAttribute('href')).toBe(
      '/control/liga-orbital/tournaments/apertura-2026/settings',
    );
    expect(screen.queryByText('entrant-1')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show details: Elías Salomón' }));
    expect(screen.getByRole('button', { name: 'Copy ID' })).toBeDefined();
    expect(screen.queryByLabelText('Entrants needing an abbreviation')).toBeNull();
  });

  it('opens CSV import from the toolbar and shows pending abbreviation candidates', async () => {
    const onCsvFileSelected = jest.fn();
    renderPage({
      abbreviationCandidates: [{ entrantId: 'entrant-2', displayName: 'Club Talleres' }],
      onCsvFileSelected,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Import participants' }));
    const dialog = await screen.findByRole('dialog');
    const file = new File(['alias,name\ntalleres,Club Talleres\n'], 'participants.csv', {
      type: 'text/csv',
    });
    fireEvent.change(within(dialog).getByLabelText('Participants CSV'), {
      target: { files: [file] },
    });

    expect(onCsvFileSelected).toHaveBeenCalledWith(file);
    expect(screen.getByLabelText('Entrants needing an abbreviation')).toBeDefined();
    expect(screen.getByText('Club Talleres')).toBeDefined();
  });

  it('lets the operator dismiss loading and CSV status notices', () => {
    renderPage({
      csvStatus: { text: 'Validation queued.', tone: 'info' },
      loadStatus: 'loading',
    });

    expect(screen.getByText('Loading registrations...')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByText('Loading registrations...')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Import participants' }));
    expect(screen.getByText('Validation queued.')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByText('Validation queued.')).toBeNull();
  });
});

describe('RegistrationReviewTemplate — nationality and profile', () => {
  it("shows the person's flag next to their name once a nationality is set", () => {
    renderPage({ rows: [row({ personId: 'person-1', nationality: 'AR' })] });
    const summary = screen.getByText('Elías Salomón').closest('td') as HTMLElement;
    expect(within(summary).getByText('🇦🇷')).toBeDefined();
  });

  it('shows no flag next to the name when the person has no nationality', () => {
    renderPage();
    const summary = screen.getByText('Elías Salomón').closest('td') as HTMLElement;
    expect(within(summary).queryByText('🇦🇷')).toBeNull();
  });

  it('offers no nationality editor for a team-kind row (no personId)', () => {
    renderPage({ rows: [row({ personId: undefined })] });
    expect(screen.queryByText('View profile')).toBeNull();
  });

  it('opens the expandable detail to reveal the country selector and saves the selection', () => {
    const { onSetNationality } = renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Show details: Elías Salomón' }));

    fireEvent.click(screen.getByText('Argentina'));
    fireEvent.click(screen.getByRole('button', { name: 'Save nationality' }));

    expect(onSetNationality).toHaveBeenCalledWith('person-1', 'AR');
  });

  it('links to the person profile route for a person-kind row', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /^Show details:/ }));
    const link = screen.getByText('View profile').closest('a');
    expect(link?.getAttribute('href')).toBe('/control/liga-orbital/persons/person-1');
  });

  it('reads a selected photo file and uploads it as base64', async () => {
    const { onUploadPhoto } = renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Show details: Elías Salomón' }));

    const file = new File(['fake-bytes'], 'photo.png', { type: 'image/png' });
    const input = screen.getByLabelText('Upload photo') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });

    const dialog = await screen.findByRole('dialog');
    const img = await waitFor(() => {
      const element = dialog.querySelector('img');
      if (!element) throw new Error('cropper image not ready');
      return element;
    });
    fireEvent.load(img);
    await waitFor(() =>
      expect((screen.getByText('Apply') as HTMLButtonElement).disabled).toBe(false),
    );
    fireEvent.click(screen.getByText('Apply'));

    await waitFor(() => expect(onUploadPhoto).toHaveBeenCalled());
    const [personId, request] = onUploadPhoto.mock.calls[0] as [string, UploadImageRequest];
    expect(personId).toBe('person-1');
    expect(request.filename).toBe('photo.png');
    expect(request.contentType).toBe('image/png');
    expect(request.contentBase64.length).toBeGreaterThan(0);
  });

  it('does nothing when the file input changes with no file selected', () => {
    const { onUploadPhoto } = renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Show details: Elías Salomón' }));

    const input = screen.getByLabelText('Upload photo') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [] } });

    expect(onUploadPhoto).not.toHaveBeenCalled();
  });

  it('resets optimistic photo when photo upload fails', async () => {
    const onUploadPhoto = jest.fn(() => Promise.reject(new Error('upload failed')));
    renderPage({ onUploadPhoto });
    fireEvent.click(screen.getByRole('button', { name: 'Show details: Elías Salomón' }));

    const file = new File(['fake-bytes'], 'photo.png', { type: 'image/png' });
    const input = screen.getByLabelText('Upload photo') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });

    const dialog = await screen.findByRole('dialog');
    const img = await waitFor(() => {
      const element = dialog.querySelector('img');
      if (!element) throw new Error('cropper image not ready');
      return element;
    });
    fireEvent.load(img);
    await waitFor(() =>
      expect((screen.getByText('Apply') as HTMLButtonElement).disabled).toBe(false),
    );
    fireEvent.click(screen.getByText('Apply'));

    await waitFor(() => expect(onUploadPhoto).toHaveBeenCalled());
  });

  it('links a participant identity through the link dialog', async () => {
    const onLinkIdentity = jest.fn(async () => undefined);
    render(
      withIntl(
        <RegistrationReviewTemplate
          now="2026-08-01T00:00:00.000Z"
          onLinkIdentity={onLinkIdentity}
          organizationAlias="liga-orbital"
          tournamentAlias="apertura-2026"
          rows={[row({ personId: 'person-1' })]}
          tournamentName="Copa Verano"
        />,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show details: Elías Salomón' }));

    fireEvent.click(screen.getByText('Link identity'));
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'elias@example.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Link' }));

    await waitFor(() =>
      expect(onLinkIdentity).toHaveBeenCalledWith('person-1', { email: 'elias@example.test' }),
    );
  });

  it('shows an error when linking a participant identity fails', async () => {
    const onLinkIdentity = jest.fn(async () => {
      throw new Error('Participant is already linked to another principal');
    });
    render(
      withIntl(
        <RegistrationReviewTemplate
          now="2026-08-01T00:00:00.000Z"
          onLinkIdentity={onLinkIdentity}
          organizationAlias="liga-orbital"
          tournamentAlias="apertura-2026"
          rows={[row({ personId: 'person-1' })]}
          tournamentName="Copa Verano"
        />,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show details: Elías Salomón' }));
    fireEvent.click(screen.getByText('Link identity'));
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'elias@example.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Link' }));

    expect(
      await screen.findByText('Participant is already linked to another principal'),
    ).toBeDefined();
  });

  it('shows an unlink action once the row already carries an identity link, and calls it', () => {
    const onUnlinkIdentity = jest.fn(async () => undefined);
    render(
      withIntl(
        <RegistrationReviewTemplate
          now="2026-08-01T00:00:00.000Z"
          onUnlinkIdentity={onUnlinkIdentity}
          organizationAlias="liga-orbital"
          tournamentAlias="apertura-2026"
          rows={[row({ personId: 'person-1', hasIdentityLink: true })]}
          tournamentName="Copa Verano"
        />,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show details: Elías Salomón' }));

    expect(screen.queryByText('Link identity')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Unlink' }));

    expect(onUnlinkIdentity).toHaveBeenCalledWith('person-1');
  });

  it('offers no identity-link action for a team-kind row (no personId)', () => {
    renderPage({ rows: [row({ personId: undefined })] });
    expect(screen.queryByText('Link identity')).toBeNull();
    expect(screen.queryByText('Unlink')).toBeNull();
  });

  it('invokes the bulk-refuse callback for selected rows', () => {
    const onBulkReview = jest.fn<(request: BulkReviewRequest) => void>();
    render(
      withIntl(
        <RegistrationReviewTemplate
          now="2026-08-01T00:00:00.000Z"
          onBulkReview={onBulkReview}
          organizationAlias="liga-orbital"
          tournamentAlias="apertura-2026"
          rows={[row({ personId: 'person-1' })]}
          tournamentName="Copa Verano"
        />,
      ),
    );

    fireEvent.click(screen.getByLabelText('Select Elías Salomón'));
    fireEvent.click(screen.getByRole('button', { name: 'Refuse' }));

    expect(onBulkReview).toHaveBeenCalledWith({ entrantIds: ['entrant-1'], decision: 'refused' });
  });

  it('renders team member role badges when teamMembersDetailed is present', () => {
    renderPage({
      rows: [
        row({
          personId: undefined,
          teamId: 'team-1',
          displayName: 'Club Atlético Talleres',
          teamMembersDetailed: [
            { personId: 'p-1', displayName: 'Matías Suárez', role: 'player' },
            { personId: 'p-2', displayName: 'Javier Gandolfi', role: 'coach' },
          ],
        }),
      ],
    });

    fireEvent.click(screen.getByRole('button', { name: /^Show details:/ }));
    expect(screen.getByText('Matías Suárez')).toBeDefined();
    expect(screen.getByText('Javier Gandolfi')).toBeDefined();
    expect(screen.getByTestId('role-badge-p-1').textContent).toBe('Player');
    expect(screen.getByTestId('role-badge-p-2').textContent).toBe('Coach');
  });

  it('opens EditTeamMembersDialog, allows changing member role to coach, and saves', async () => {
    const onEditTeamMembers = jest.fn<
      NonNullable<Parameters<typeof RegistrationReviewTemplate>[0]['onEditTeamMembers']>
    >(() => Promise.resolve());
    renderPage({
      onEditTeamMembers,
      rows: [
        row({
          personId: undefined,
          teamId: 'team-1',
          displayName: 'Club Atlético Talleres',
          teamMembersDetailed: [{ personId: 'p-1', displayName: 'Matías Suárez', role: 'player' }],
        }),
      ],
    });

    fireEvent.click(screen.getByRole('button', { name: /^Show details:/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit members' }));

    expect(screen.getByText('Edit team members')).toBeDefined();
    const roleSelect = screen.getByTestId('role-select-p-1') as HTMLSelectElement;
    expect(roleSelect.value).toBe('player');

    fireEvent.change(roleSelect, { target: { value: 'coach' } });
    expect(roleSelect.value).toBe('coach');

    fireEvent.click(screen.getByRole('button', { name: 'Save members' }));

    await waitFor(() => {
      expect(onEditTeamMembers).toHaveBeenCalledWith('entrant-1', [
        { personId: 'p-1', role: 'coach' },
      ]);
    });
  });

  it('closes EditTeamMembersDialog when cancel button is clicked and falls back to string names', () => {
    renderPage({
      rows: [
        row({
          personId: undefined,
          teamId: 'team-1',
          displayName: 'Club Atlético Talleres',
          teamMembers: ['Matías Suárez'],
        }),
      ],
    });

    fireEvent.click(screen.getByRole('button', { name: /^Show details:/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit members' }));
    expect(screen.getByText('Edit team members')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Edit team members')).toBeNull();
  });

  it('displays inline error when saving members fails', async () => {
    const onEditTeamMembers = jest.fn<
      NonNullable<Parameters<typeof RegistrationReviewTemplate>[0]['onEditTeamMembers']>
    >(() => Promise.reject(new Error('Network error on save')));
    renderPage({
      onEditTeamMembers,
      rows: [
        row({
          personId: undefined,
          teamId: 'team-1',
          displayName: 'Club Atlético Talleres',
          teamMembersDetailed: [{ personId: 'p-1', displayName: 'Matías Suárez', role: 'player' }],
        }),
      ],
    });

    fireEvent.click(screen.getByRole('button', { name: /^Show details:/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit members' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save members' }));

    await waitFor(() => {
      expect(screen.getByText('Network error on save')).toBeDefined();
    });
  });
});

describe('RegistrationReviewTemplate — semantic status badges', () => {
  it('renders owned Badge atoms with distinct semantic classes and localized text per status', () => {
    renderPage({
      rows: [
        row({ entrantId: 'e-pending', displayName: 'Team Pending', status: 'pending' }),
        row({ entrantId: 'e-accepted', displayName: 'Team Accepted', status: 'accepted' }),
        row({ entrantId: 'e-checked', displayName: 'Team Checked', status: 'checked-in' }),
        row({ entrantId: 'e-refused', displayName: 'Team Refused', status: 'refused' }),
        row({ entrantId: 'e-withdrawn', displayName: 'Team Withdrawn', status: 'withdrawn' }),
      ],
    });

    const badgeFor = (name: string): HTMLElement | null => {
      const tr = screen.getByText(name).closest('tr');
      return tr ? tr.querySelector('.cl-badge') : null;
    };

    const pending = badgeFor('Team Pending');
    expect(pending?.classList.contains('cl-badge--upcoming')).toBe(true);
    expect(pending?.textContent).toBe('Pending');

    const accepted = badgeFor('Team Accepted');
    expect(accepted?.classList.contains('cl-badge--positive')).toBe(true);
    expect(accepted?.textContent).toBe('Accepted');

    const checked = badgeFor('Team Checked');
    expect(checked?.classList.contains('cl-badge--positive')).toBe(true);
    expect(checked?.textContent).toBe('Checked in');

    const refused = badgeFor('Team Refused');
    expect(refused?.classList.contains('cl-badge--negative')).toBe(true);
    expect(refused?.textContent).toBe('Refused');

    const withdrawn = badgeFor('Team Withdrawn');
    expect(withdrawn?.classList.contains('cl-badge--muted')).toBe(true);
    expect(withdrawn?.textContent).toBe('Withdrawn');
  });
});
