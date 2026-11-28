#!/usr/bin/env bash
# Repairs a published release: attaches the assets it lacks and rewrites its manifest (see RELEASE.md, "CLI binary releases").
# Driven by copalibre-cli-release.yml. Two checkouts are involved, and the script takes each from
# the right place: the release tooling (this script and write-release-manifest.mjs) from its own
# location, and the release itself (git HEAD, apps/copalibre/install.sh) from the working
# directory, which must be the checkout of the release tag.
#
#   repair.sh missing  <version>
#       prints the asset names the release lacks: write-release-manifest.mjs ASSET_NAMES, then
#       release-manifest.json and SHA256SUMS.
#   repair.sh assemble <version> <new-dir> <out-dir>
#       fills <out-dir> with every asset: the ones attached to the release, downloaded, and the
#       missing ones copied from <new-dir>, the new build. install.sh must match the checkout.
#       Writes release-manifest.json and SHA256SUMS over all of them. The images section is the
#       attached manifest's; a release without one reads its images from the registry with
#       skopeo inspect --raw. The digests of attached assets stay as they are.
#   repair.sh upload   <version> <out-dir> <missing-name>...
#       uploads the missing assets, publishes copalibre.mcpb to Smithery when it was one of them
#       (a refusal that says "already exists" counts as done), then uploads the manifest and
#       SHA256SUMS with --clobber.
set -euo pipefail

REGISTRY="ghcr.io/sebasoft"
SMITHERY_NAME="SebaSOFT/copalibre"
tooling=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)

die() {
  echo "repair: $*" >&2
  exit 1
}

# asset_names: the release's asset names, one per line, from write-release-manifest.mjs.
asset_names() {
  # The module path goes in the environment: as an argument it would make the module run its CLI.
  WRM_PATH="$tooling/scripts/release/write-release-manifest.mjs" node --input-type=module -e '
    const { pathToFileURL } = await import("node:url");
    const { ASSET_NAMES } = await import(pathToFileURL(process.env.WRM_PATH).href);
    console.log(ASSET_NAMES.join("\n"));'
}

# attached_names <tag>: the names of the assets attached to the release, one per line.
attached_names() {
  gh release view "$1" --json assets --jq '.assets[].name' || die "$1 has no GitHub Release"
}

# registry_digest <ref>: the index digest the registry reports for a ref.
registry_digest() {
  local hash
  hash=$(skopeo inspect --raw "docker://$1" | sha256sum | cut -d' ' -f1) || return 1
  printf 'sha256:%s\n' "$hash"
}

# publish_smithery <mcpb> <version>: the same tolerance as publish.sh's smithery step.
publish_smithery() {
  local output
  if output=$(yarn smithery mcp publish "$1" -n "$SMITHERY_NAME" 2>&1); then
    printf '%s\n' "$output"
  elif grep -qi 'already exists' <<<"$output"; then
    echo "Smithery already has $2"
  else
    printf '%s\n' "$output" >&2
    die "Smithery refused $2"
  fi
}

cmd_missing() {
  local version="$1" attached name
  attached=$(attached_names "v$version")
  while IFS= read -r name; do
    grep -qxF -- "$name" <<<"$attached" || echo "$name"
  done < <(asset_names; printf '%s\n' release-manifest.json SHA256SUMS)
}

cmd_assemble() {
  local version="$1" new_dir="$2" out="$3" tag name revision status
  tag="v$version"
  revision=$(git rev-parse HEAD)
  mkdir -p "$out"
  scratch=$(mktemp -d)
  trap 'rm -rf "${scratch:-}"' EXIT

  local attached
  attached=$(attached_names "$tag")
  for name in $(asset_names) release-manifest.json SHA256SUMS; do
    if grep -qxF -- "$name" <<<"$attached"; then
      gh release download "$tag" --pattern "$name" --dir "$out" --clobber
    fi
  done

  # The attached install.sh is the one the checkout's tag published: a different copy means the
  # checkout is not the release, and the manifest would describe bytes nobody attached.
  if [ -f "$out/install.sh" ] && ! cmp -s "$out/install.sh" "$PWD/apps/copalibre/install.sh"; then
    die "the attached install.sh differs from apps/copalibre/install.sh in this checkout"
  fi

  while IFS= read -r name; do
    if [ ! -f "$out/$name" ]; then
      [ -f "$new_dir/$name" ] || die "$name is missing from the new build in $new_dir"
      cp "$new_dir/$name" "$out/$name"
    fi
  done < <(asset_names)

  # Images: the attached manifest's, when it records any; otherwise the registry's.
  local images="$scratch/images.json"
  status=0
  if [ -f "$out/release-manifest.json" ]; then
    node -e '
      const fs = require("node:fs");
      const [manifest, file, revision] = process.argv.slice(1);
      const images = JSON.parse(fs.readFileSync(manifest, "utf8")).images ?? [];
      if (images.length === 0) process.exit(3);
      const artifacts = images.map(({ name, indexDigest, platforms }) => ({
        name,
        indexDigest,
        platforms: platforms.join(","),
      }));
      fs.writeFileSync(file, JSON.stringify({ revision, artifacts }));' \
      "$out/release-manifest.json" "$images" "$revision" || status=$?
  else
    status=3
  fi
  if [ "$status" -eq 3 ]; then
    local runtime web
    runtime=$(registry_digest "$REGISTRY/copalibre:$version") \
      || die "cannot read $REGISTRY/copalibre:$version from the registry"
    web=$(registry_digest "$REGISTRY/copalibre-web:$version") \
      || die "cannot read $REGISTRY/copalibre-web:$version from the registry"
    node -e '
      const fs = require("node:fs");
      const [file, revision, runtime, web] = process.argv.slice(1);
      const platforms = "linux/amd64,linux/arm64";
      fs.writeFileSync(file, JSON.stringify({ revision, artifacts: [
        { name: "runtime", indexDigest: runtime, platforms },
        { name: "web", indexDigest: web, platforms },
      ] }));' "$images" "$revision" "$runtime" "$web"
  elif [ "$status" -ne 0 ]; then
    die "the attached release-manifest.json cannot be read"
  fi

  node "$tooling/scripts/release/write-release-manifest.mjs" "$out" \
    --version "$version" --revision "$revision" --images "$images" \
    --install "$PWD/apps/copalibre/install.sh"
  node "$tooling/scripts/release/write-release-manifest.mjs" --check "$out"
}

cmd_upload() {
  local version="$1" out="$2" tag files=() name
  shift 2
  tag="v$version"
  [ "$#" -gt 0 ] || die "upload needs the missing asset names"
  for name in "$@"; do files+=("$out/$name"); done
  gh release upload "$tag" "${files[@]}" --clobber
  for name in "$@"; do
    if [ "$name" = copalibre.mcpb ]; then
      publish_smithery "$out/copalibre.mcpb" "$version"
    fi
  done
  gh release upload "$tag" "$out/release-manifest.json" "$out/SHA256SUMS" --clobber
}

command="${1:-}"
shift || true
case "$command" in
  missing)
    [ "$#" -eq 1 ] || die "usage: repair.sh missing <version>"
    cmd_missing "$1"
    ;;
  assemble)
    [ "$#" -eq 3 ] || die "usage: repair.sh assemble <version> <new-dir> <out-dir>"
    cmd_assemble "$@"
    ;;
  upload)
    [ "$#" -ge 3 ] || die "usage: repair.sh upload <version> <out-dir> <missing-name>..."
    cmd_upload "$@"
    ;;
  *) die "usage: repair.sh missing|assemble|upload ..." ;;
esac
