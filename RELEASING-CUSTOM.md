# Releasing the custom build

Fork-only runbook for the `release/custom` branch. Releases are signed Windows NSIS
installers published on https://github.com/yaniswav/deadlock-mod-manager with their own
updater channel (`latest.json` on the fork's latest release, signed with the fork's key).
The app identifier is unchanged, so the custom installer upgrades an official install in place.

## One-time setup

1. Enable Actions on the fork (repo Settings > Actions > General), then disable every
   upstream workflow so only `release-custom.yml` runs:

   ```sh
   R=yaniswav/deadlock-mod-manager
   gh workflow list -R $R --all --json name,path \
     --jq '.[] | select(.path != ".github/workflows/release-custom.yml") | .path' |
     while read -r wf; do gh workflow disable "$(basename "$wf")" -R $R; done
   ```

2. Add the two signing secrets. The values are read from the local files and never printed:

   ```sh
   gh secret set TAURI_PRIVATE_KEY -R yaniswav/deadlock-mod-manager < ~/.tauri/dmm-sync.key
   gh secret set TAURI_PRIVATE_KEY_PASSWORD -R yaniswav/deadlock-mod-manager < ~/.tauri/dmm-sync.password
   ```

   If the first build fails to decrypt the key, check that the password secret has no
   trailing newline.

3. Back up `~/.tauri/dmm-sync.key` and `~/.tauri/dmm-sync.password` (password manager or
   offline storage). If the key is lost, installed custom builds can no longer auto-update.
   Never commit the private key or the password.

## Cutting a release

1. Version rule: always the next patch of the official version plus `-sync.N`.
   Official `2.5.0` -> `2.5.1-sync.1`, then `2.5.1-sync.2`, and so on.
   Never use `2.5.0-sync.1`: in semver it sorts before `2.5.0`, so the updater would not
   offer it over an official 2.5.0 install.
2. Set the version in `apps/desktop/package.json`, `apps/desktop/src-tauri/Cargo.toml`
   (`[package] version`) and the `deadlock-mod-manager` entry of `apps/desktop/Cargo.lock`
   (CI checks with `--locked`).
3. Commit on `release/custom`, then tag and push:

   ```sh
   git tag v2.5.1-sync.1
   git push origin release/custom v2.5.1-sync.1
   ```

   The tag must equal `v` + the `package.json` version, or the workflow stops.
   To rebuild an existing tag: `gh workflow run release-custom.yml -R yaniswav/deadlock-mod-manager --ref release/custom -f tag=v2.5.1-sync.1`
   (manual dispatch may require the workflow to exist on the fork's default branch).

If the build compiles but publishing fails with `Resource not accessible by integration`, create the
release yourself first (`gh release create vX --verify-tag --title ... --notes ...`) and re-run the
failed job: the action then only uploads the assets. The installer is also kept as a workflow artifact
(`windows-installer`) for 7 days, so a failed publish never needs a rebuild: download it and run
`gh release upload`. `latest.json` is only produced by the successful publish step.

The workflow publishes a normal (non-draft) release with the `-setup.exe`, its `.sig` and
`latest.json`. Installed custom builds pick it up through the updater.

## Only the release workflow runs on the fork

GitHub disabled Actions on this fork because the upstream workflows (schedules, deploys, nightly
builds) waste compute here. `release/custom` keeps only `release-custom.yml`, and `release/custom` is
the fork's default branch so scheduled upstream workflows on `main` are never picked up. When
merging upstream, keep deleting the other workflow files (`git rm .github/workflows/<other>.yml`).

## Stable download link

Each release also gets a copy of the installer named `Deadlock-Mod-Manager-Squads-setup.exe`.
`https://github.com/<owner>/<repo>/releases/latest/download/Deadlock-Mod-Manager-Squads-setup.exe`
therefore always serves the latest published (non-prerelease) installer, and a short link on a
web server can simply redirect to it. For a release built before this step existed, upload the
copy by hand: download the `-setup.exe`, rename it, then `gh release upload <tag> <file> --clobber`.

## Integrating a new official release

```sh
git fetch upstream
git checkout main && git merge --ff-only upstream/main && git push origin main
git checkout feature/friend-skin-sync && git rebase main   # resolve conflicts
pnpm install && pnpm check-types && pnpm lint && cargo test   # cargo test from apps/desktop
git push --force-with-lease origin feature/friend-skin-sync
git checkout release/custom && git merge feature/friend-skin-sync
```

Keep the fork-specific values on `release/custom` when resolving conflicts (updater
`pubkey` and `endpoints` in `tauri.conf.json`, the version), then bump the version per the
rule above, commit, tag and push the tag.

## Windows SmartScreen

The installer is not Authenticode-signed, so Windows SmartScreen warns on first run.
Click **More info**, then **Run anyway**.
