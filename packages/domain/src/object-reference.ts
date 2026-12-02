/**
 * A profile-agnostic pointer to a stored object. Only the storage adapter's own
 * implementation knows whether `key` resolves to an S3 object key or a path
 * under a local root directory.
 */
export interface ObjectReference {
  readonly key: string;
}
