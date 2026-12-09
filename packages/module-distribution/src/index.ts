export {
  MODULE_MANIFEST_SCHEMA,
  validateModuleManifest,
  type ModuleAssetDescriptor,
  type ModuleAssetKind,
  type ModuleKind,
  type ModuleManifest,
  type ManifestValidationFailure,
} from './manifest.js';

export {
  ARTIFACT_FILENAME,
  ASSETS_DIRECTORY_NAME,
  MANIFEST_FILENAME,
  ModulePackageReadError,
  readModulePackage,
  type RawModulePackage,
} from './package-format.js';

export {
  MAX_ASSET_DIMENSIONS,
  MAX_ASSET_SIZE_BYTES,
  validateModuleAssets,
  type AssetValidationFailure,
} from './assets.js';

export { buildValidationRegistry } from './registry.js';

export { ModuleValidationError, type ModuleValidationFailure } from './errors.js';

export {
  validateModulePackage,
  validateModulePackageOrThrow,
  type ValidateModulePackageOptions,
  type ValidatedModule,
} from './validate.js';

export {
  AUTHORED_MODULE_SOURCE,
  CURATED_MODULE_REPOSITORY,
  GIT_ALLOWED_PROTOCOLS,
  ModuleFetchError,
  alternateModuleSource,
  assertModuleAlias,
  fetchModule,
  listPublishedVersions,
  parseModuleTagVersions,
  resolveModuleVersion,
  type FetchedModule,
  type ModuleSource,
  type ModuleSourceKind,
} from './fetch.js';

export {
  ModuleAliasConflictError,
  UnsatisfiedModuleCapabilitiesError,
  importValidatedModule,
  type ImportModuleOptions,
  type ImportModuleReport,
} from './import.js';

export {
  ASSET_STORAGE_REMEDY,
  FILESYSTEM_ASSET_STORAGE_REMEDY,
  describeAssetStorageProblem,
  evaluateCoreVersionCompatibility,
  readInstalledAsset,
  verifyAssets,
  verifyInstalledModule,
  type AssetStorageProblem,
} from './verify.js';

export {
  allowListedSources,
  documentFor,
  latestPerAlias,
  resolveSource,
  runningCopalibreVersion,
  sourceFor,
} from './operations.js';

export {
  packageAuthoredModule,
  type AuthoredModule,
  type PackagedAuthoredModule,
} from './author.js';

export {
  submitModule,
  systemGitCommandRunner,
  type GitCommandRunner,
  type SubmitOptions,
  type SubmitResult,
} from './submit.js';
