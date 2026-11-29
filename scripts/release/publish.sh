#!/usr/bin/env bash
# Publishes one release in five steps (see RELEASE.md, "What happens automatically on merge"). Each step prints "==> <step>" and is
# idempotent, so a re-run finishes a release with the same artifacts.
#
#   publish.sh [--dry-run] <version> <dir>
#
# <dir> is the merged artifact directory of release.yml: the assets at its top level (the CLI
# binaries, copalibre.mcpb, install.sh, release-manifest.json and SHA256SUMS) and the images in
# <dir>/images (images.json, runtime.tar, web.tar). The published commit is the manifest's revision.
# The tooling is this script's own checkout; <dir> and the git tags are read from the working
# directory, which is the release checkout.
#
# Steps, in order: draft, assets, images, release, latest. They use gh and skopeo only. Before the
# draft, the script refuses a tag that names another commit. `latest` moves only for the newest stable
# release: a pre-release, or a backport older than another stable tag, leaves `latest` and the
# GitHub "Latest" mark where they are.
#
# --dry-run checks every input without network access: the files, the manifest's digests, each
# archive's digest and index digest against images.json, the refs and the pre-release flag. It
# then prints the commands it would run. When the tag already exists it prints that merging would
# not release, and exits 0.
set -euo pipefail

REGISTRY="ghcr.io/sebasoft"

die() {
  echo "publish: $*" >&2
  exit 1
}

step() {
  echo "==> $1"
}

# json_get <file> <dotted.path>: prints one value of a JSON file.
json_get() {
  node -e '
    const fs = require("node:fs");
    let value = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    for (const key of process.argv[2].split(".")) value = value?.[key];
    if (value === undefined) process.exit(2);
    process.stdout.write(String(value));' "$1" "$2"
}

# image_field <name> <field>: prints a field of the named archive in <dir>/images/images.json.
image_field() {
  node -e '
    const fs = require("node:fs");
    const [file, name, field] = process.argv.slice(1);
    const artifact = JSON.parse(fs.readFileSync(file, "utf8")).artifacts.find((a) => a.name === name);
    if (!artifact) process.exit(2);
    process.stdout.write(String(artifact[field]));' "$images_json" "$1" "$2"
}

# archive_index_digest <archive>: prints the digest of the archive's single image index.
archive_index_digest() {
  tar -xOf "$1" index.json | node -e '
    let raw = "";
    process.stdin.on("data", (chunk) => (raw += chunk)).on("end", () => {
      const [entry, ...rest] = JSON.parse(raw).manifests ?? [];
      if (!entry || rest.length > 0) process.exit(2);
      process.stdout.write(entry.digest);
    });'
}

# registry_digest <ref>: prints the index digest the registry reports for a ref, or fails.
registry_digest() {
  local hash
  hash=$(skopeo inspect --raw "docker://$1" 2>/dev/null | sha256sum | cut -d' ' -f1) || return 1
  printf 'sha256:%s\n' "$hash"
}

# asset_names: the files of <dir> this script attaches, one per line.
asset_names() {
  node -e '
    const m = JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8"));
    for (const asset of m.assets) console.log(asset.name);
    console.log("release-manifest.json");
    console.log("SHA256SUMS");' "$manifest"
}

dry_run=false
if [ "${1:-}" = "--dry-run" ]; then
  dry_run=true
  shift
fi
version="${1:-}"
dir="${2:-}"
[ -n "$version" ] && [ -n "$dir" ] || die "usage: publish.sh [--dry-run] <version> <dir>"
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]] || die "$version is not a release version"
[ -d "$dir" ] || die "$dir is not a directory"

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
root=$(cd "$here/../.." && pwd)
tag="v$version"
prerelease=false
if [[ "$version" == *-* ]]; then prerelease=true; fi
manifest="$dir/release-manifest.json"
images_json="$dir/images/images.json"
runtime_ref="$REGISTRY/copalibre:$version"
web_ref="$REGISTRY/copalibre-web:$version"

check_inputs() {
  [ -f "$manifest" ] || die "$manifest is missing"
  [ "$(json_get "$manifest" version)" = "$version" ] || die "$manifest is not for $version"
  local revision
  revision=$(json_get "$manifest" revision) || die "$manifest has no revision"
  [[ "$revision" =~ ^[0-9a-f]{40}$ ]] || die "$manifest revision is not a commit SHA"
  node "$root/scripts/release/write-release-manifest.mjs" --check "$dir" \
    || die "$dir does not match its release manifest"
  [ -f "$images_json" ] || die "$images_json is missing"
  local target expected actual archive
  for target in runtime web; do
    archive="$dir/images/$target.tar"
    [ -f "$archive" ] || die "$archive is missing"
    expected=$(image_field "$target" sha256) || die "$target is not in images.json"
    actual=$(sha256sum "$archive" | cut -d' ' -f1)
    [ "$expected" = "$actual" ] || die "$archive changed after it was built"
    expected=$(image_field "$target" indexDigest)
    actual=$(archive_index_digest "$archive") || die "$archive has no single image index"
    [ "$expected" = "$actual" ] || die "$archive has index $actual, but images.json records $expected"
  done
}

# publish_ref <ref> <target>: pushes the archive unless the registry already holds its index.
publish_ref() {
  local ref="$1" target="$2" expected actual
  expected=$(image_field "$target" indexDigest) || die "$target is not in images.json"
  if actual=$(registry_digest "$ref") && [ "$actual" = "$expected" ]; then
    echo "$ref already is $expected"
    return 0
  fi
  "$root/scripts/release/candidate-images.sh" publish "$dir/images" "$ref"
}

create_draft() {
  if [ "$prerelease" = true ]; then
    gh release create "$tag" --draft --target "$revision" --generate-notes --prerelease
  else
    gh release create "$tag" --draft --target "$revision" --generate-notes
  fi
}

# tag_commit: the commit the tag names, or nothing when the tag does not exist. A failed API call
# stops the script: gh prints the error body on stdout, so it must never be read as a commit.
# matching-refs answers 200 with an empty list for a missing tag, unlike commits/<tag> (422).
tag_commit() {
  local refs kind sha
  refs=$(gh api "repos/{owner}/{repo}/git/matching-refs/tags/$tag" \
    --jq ".[] | select(.ref == \"refs/tags/$tag\") | \"\\(.object.type) \\(.object.sha)\"") ||
    die "cannot read tag $tag from GitHub"
  [ -n "$refs" ] || return 0
  read -r kind sha <<<"$refs"
  if [ "$kind" = tag ]; then
    sha=$(gh api "repos/{owner}/{repo}/git/tags/$sha" --jq .object.sha) ||
      die "cannot read annotated tag $tag from GitHub"
  fi
  [[ "$sha" =~ ^[0-9a-f]{40}$ ]] || die "tag $tag resolves to '$sha', which is not a commit"
  printf '%s\n' "$sha"
}

# stable_tag_names: the names of the v* tags, one per line. A dry run reads the local tags; a real
# run asks GitHub, which holds every tag.
stable_tag_names() {
  if [ "$dry_run" = true ]; then
    git tag --list 'v*'
  else
    gh api "repos/{owner}/{repo}/tags" --paginate --jq '.[].name'
  fi
}

# newest_stable: prints true when <version> is a stable release and no other stable tag is newer,
# false otherwise. The ordering is verify-release-complete.mjs's compareVersions.
newest_stable() {
  if [ "$prerelease" = true ]; then
    echo false
    return 0
  fi
  local tags
  tags=$(stable_tag_names) || die "cannot list the tags"
  printf '%s\n' "$tags" | VRC_PATH="$root/scripts/release/verify-release-complete.mjs" VERSION="$version" \
    node --input-type=module -e '
      import { readFileSync } from "node:fs";
      import { pathToFileURL } from "node:url";
      const { compareVersions } = await import(pathToFileURL(process.env.VRC_PATH).href);
      const version = process.env.VERSION;
      const newer = readFileSync(0, "utf8").split("\n")
        .map((line) => /^v(\d+\.\d+\.\d+)$/.exec(line.trim())?.[1])
        .filter((other) => other !== undefined && other !== version)
        .filter((other) => compareVersions(other, version) > 0);
      process.stdout.write(newer.length === 0 ? "true" : "false");'
}

check_inputs
revision=$(json_get "$manifest" revision)

if [ "$dry_run" = true ]; then
  if git rev-parse --verify --quiet "refs/tags/$tag" >/dev/null 2>&1; then
    echo "$tag already exists: merging would not release. Nothing to publish."
    exit 0
  fi
  dry_newest=$(newest_stable)
  echo "Dry run: inputs verified. Would publish $tag at $revision (pre-release: $prerelease)."
  step draft
  echo "would run: gh release create $tag --draft --target $revision --generate-notes"
  step assets
  echo "would run: gh release upload $tag <each asset not attached with the same digest> --clobber"
  step images
  echo "would run: candidate-images.sh publish $dir/images $runtime_ref $web_ref (skipping any ref already at its index digest)"
  step release
  if [ "$dry_newest" = true ]; then
    echo "would run: gh release edit $tag --draft=false --latest, then read the tag back"
  else
    echo "would run: gh release edit $tag --draft=false --latest=false, then read the tag back"
  fi
  step latest
  if [ "$prerelease" = true ]; then
    echo "skipped: $version is a pre-release"
  elif [ "$dry_newest" != true ]; then
    echo "skipped: $tag is not the newest stable release; latest stays where it is"
  else
    echo "would run: candidate-images.sh publish $dir/images $REGISTRY/copalibre:latest $REGISTRY/copalibre-web:latest"
  fi
  exit 0
fi

# A tag that names another commit is refused before anything is drafted, uploaded or pushed.
before=$(tag_commit)
if [ -n "$before" ] && [ "$before" != "$revision" ]; then
  die "tag $tag names $before, not $revision; refusing to publish the release"
fi

step draft
if ! gh release view "$tag" >/dev/null 2>&1; then
  create_draft
elif [ "$(gh release view "$tag" --json isDraft --jq .isDraft)" != true ]; then
  echo "$tag is already published"
else
  target=$(gh release view "$tag" --json targetCommitish --jq .targetCommitish)
  if [ "$target" = "$revision" ]; then
    echo "reusing the draft $tag at $revision"
  else
    echo "deleting the draft $tag, which targets $target"
    gh release delete "$tag" --yes
    create_draft
  fi
fi

step assets
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
attached=$(gh release view "$tag" --json assets --jq '.assets[].name')
mapfile -t names < <(asset_names)
for name in "${names[@]}"; do
  if grep -qxF -- "$name" <<<"$attached" \
    && gh release download "$tag" --pattern "$name" --dir "$scratch" --clobber \
    && cmp -s "$scratch/$name" "$dir/$name"; then
    echo "$name is attached with the same digest"
    continue
  fi
  gh release upload "$tag" "$dir/$name" --clobber
  echo "attached $name"
done

step images
publish_ref "$runtime_ref" runtime
publish_ref "$web_ref" web

newest=$(newest_stable)
step release
if [ "$(gh release view "$tag" --json isDraft --jq .isDraft)" = true ]; then
  if [ "$newest" = true ]; then
    gh release edit "$tag" --draft=false --latest
  else
    gh release edit "$tag" --draft=false --latest=false
  fi
else
  echo "$tag is already published"
fi
# Publishing the draft creates the tag; the API may take a moment to resolve it.
after=""
for _ in 1 2 3 4 5 6; do
  after=$(tag_commit)
  [ -n "$after" ] && break
  sleep "${PUBLISH_TAG_RETRY_SECONDS:-5}"
done
[ "$after" = "$revision" ] || die "tag $tag names '${after:-nothing}' after publishing, not $revision"
echo "$tag names $revision"

step latest
if [ "$prerelease" = true ]; then
  echo "$version is a pre-release; latest stays where it is"
elif [ "$newest" != true ]; then
  echo "$tag is not the newest stable release; latest stays where it is"
else
  publish_ref "$REGISTRY/copalibre:latest" runtime
  publish_ref "$REGISTRY/copalibre-web:latest" web
fi

