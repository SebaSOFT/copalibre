import { HealthController } from '../health.controller.js';
import { DiagnosticsController } from '../modules/admin/diagnostics.controller.js';
import { AdminModulesController } from '../controllers/admin-modules.controller.js';
import { AdminStatisticsController } from '../controllers/admin-statistics.controller.js';
import { AuthoredModulesController } from '../controllers/authored-modules.controller.js';
import { DataExportController } from '../controllers/data-export.controller.js';
import { DataImportExportController } from '../controllers/data-import-export.controller.js';
import { InstallationBootstrapController } from '../controllers/installation-bootstrap.controller.js';
import { MatchControlController } from '../controllers/match-control.controller.js';
import { OrganizationsController } from '../controllers/organizations.controller.js';
import { DisciplinesController } from '../controllers/disciplines.controller.js';
import { EntrantsController } from '../controllers/entrants.controller.js';
import { RegistrationsController } from '../controllers/registrations.controller.js';
import { OrganizationScheduleController } from '../controllers/organization-schedule.controller.js';
import { SchedulesController } from '../controllers/schedules.controller.js';
import { SeedingController } from '../controllers/seeding.controller.js';
import { QualificationController } from '../controllers/qualification.controller.js';
import { StagesController } from '../controllers/stages.controller.js';
import { DisplayTokenController } from '../controllers/broadcast.controller.js';
import { StandingsController } from '../controllers/standings.controller.js';
import { TableProjectionsController } from '../controllers/table-projections.controller.js';
import { TournamentsController } from '../controllers/tournaments.controller.js';
import { TournamentProfilesController } from '../controllers/tournament-profiles.controller.js';
import { ZonesGroupsController } from '../controllers/zones-groups.controller.js';
import { ClubsController } from '../controllers/clubs.controller.js';
import { ClubPortalController } from '../controllers/club-portal.controller.js';
import { ResourcesController } from '../controllers/resources.controller.js';
import { AuditTrailController } from '../controllers/audit-trail.controller.js';
import {
  InstallationRoleController,
  InvitationAcceptanceController,
  OrganizationAccessController,
} from '../controllers/organization-access.controller.js';
import {
  ParticipantIdentityLinksController,
  ParticipantsController,
} from '../controllers/participants.controller.js';
import {
  ParticipantReportsController,
  ReportReviewController,
} from '../controllers/reports.controller.js';
import { PublicProjectionsController } from '../controllers/public-projections.controller.js';
import { PublicTournamentListingController } from '../controllers/public-tournament-listing.controller.js';
import { PublicSitemapController } from '../controllers/public-sitemap.controller.js';
import { PublicOrganizationClubController } from '../controllers/public-organization-club.controller.js';
import {
  NativeAuthController,
  PersonalAccessTokenController,
} from '../controllers/auth.controller.js';
import {
  ClubMediaController,
  OrganizationMediaController,
  PersonMediaController,
  TournamentMediaController,
} from '../controllers/identity-media.controller.js';
import { PublicObjectsController } from '../controllers/public-objects.controller.js';

/**
 * The controllers the OpenAPI artifact is generated from.
 *
 * Separate from `AppModule` because generation must run without a database or a
 * reachable identity provider, and identical to it by test: a controller the app
 * serves and the contract omits is a route no client can discover, and nothing
 * else in the build would notice.
 */
export const OPENAPI_CONTROLLERS = [
  HealthController,
  DiagnosticsController,
  OrganizationsController,
  TournamentsController,
  TournamentProfilesController,
  TournamentMediaController,
  RegistrationsController,
  EntrantsController,
  DisciplinesController,
  SchedulesController,
  OrganizationScheduleController,
  MatchControlController,
  DataImportExportController,
  DataExportController,
  StandingsController,
  TableProjectionsController,
  SeedingController,
  QualificationController,
  StagesController,
  DisplayTokenController,
  OrganizationAccessController,
  InvitationAcceptanceController,
  InstallationRoleController,
  ParticipantsController,
  ParticipantIdentityLinksController,
  ParticipantReportsController,
  ReportReviewController,
  InstallationBootstrapController,
  PublicTournamentListingController,
  PublicSitemapController,
  PublicOrganizationClubController,
  PublicProjectionsController,
  PublicObjectsController,
  NativeAuthController,
  PersonalAccessTokenController,
  AdminStatisticsController,
  AdminModulesController,
  AuthoredModulesController,
  PersonMediaController,
  ClubMediaController,
  OrganizationMediaController,
  ClubsController,
  ClubPortalController,
  ResourcesController,
  AuditTrailController,
  ZonesGroupsController,
] as const;
