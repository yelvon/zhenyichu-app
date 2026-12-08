# Expo / React Native app delivery with GitHub and EAS cloud builds

## Scope and boundary

- Use this skill to take an Expo / React Native app from local code to an installable Android APK through the user's GitHub repo and EAS cloud builds, as proven end to end on the 珍衣橱 project (yelvon/zhenyichu-app, first successful build on 2026-12-08 after three preventable failures).

- Pair it with `vercel_react_native_skills` for the code itself. This skill covers delivery only, meaning repo pushes, preflight, cloud builds and artifact handover.

- Keep account creation, passwords and verification codes with the user. Guide the steps, let the user register and type secrets into Secure Vault cards, and never ask for a password, PAT or token in chat to work around a missing integration permission.

## Push code through the GitHub snapshot channel

- Push with `/opt/hatch/bin/github push-files` using a NUL separated paths manifest file. The channel carries UTF-8 text only, so binary files such as icon PNGs and mockup images never reach the repo through it.

- Expect pushes to be slow and occasionally interrupted by service restarts. Read the remote head with `list_commits` before and after every push, and never assume a push landed because the call was dispatched.

- Push in small batches, a few files per call, and push a large lock file on its own. A manifest left in /tmp disappears when the service restarts, so recreate it instead of hunting for it.

- Record every landed commit, its file list and its purpose in a sync record file beside the project, so the next session can reconcile local and remote state without guessing.

- Design around the binary limit instead of fighting it. Either keep binary assets out of the build path (see the preflight section) or have the user push them once from their own computer with real git.

## Run the preflight before any EAS build

- Run `npx expo-doctor` and require 20/20 before submitting a build. The two checks it failed on the 珍衣橱 project, missing icon files and the missing expo-font peer dependency, were exactly the two that later failed the cloud build.

- Simulate the cloud build locally before submitting. Copy the project to a scratch directory without node_modules and without assets/, link node_modules back in, and run `npx expo prebuild --platform android --no-install`. EAS builds from a fresh clone of the repo, so anything that only exists on your machine will be missing there.

- Check that app.json carries android.package and ios.bundleIdentifier, and after the EAS project exists, extra.eas.projectId and owner. A project created in the web dashboard is not linked to the code until projectId is written into app.json, and the build fails in seconds with "EAS project not configured" when it is missing.

- Check peer dependencies explicitly, not just direct ones. @expo/vector-icons needs expo-font, and `npx expo install expo-font` picks the version matching the SDK.

- Grep the source for network calls when the app is meant to be local only, and confirm no analytics or tracking SDK slipped in.

## Handle icons and other binary assets

- Remember that prebuild fails hard when app.json references an icon file that is absent from the repo, with an ENOENT on ./assets/icon.png.

- When the real icon is not final yet, remove the icon, adaptiveIcon image and favicon references from app.json and ship with the default Expo icon. Restore the references only after the real PNG files are actually in the repo.

- Never use eas.json prebuildCommand to generate files before prebuild. Per the Expo docs it overrides the prebuild command itself, EAS runs it as `npx expo <prebuildCommand>` and appends --platform and --non-interactive, so a value like `node scripts/setup.mjs` dies with "unknown or unexpected option: --platform". This was verified against the official eas.json reference and one failed build.

- Keep a placeholder generator script in the repo for local runs if useful, but do not wire it into the cloud build.

## Run the EAS build from the web dashboard

- Have the user register their own Expo account first. Log in through the browser with Continue with Google when the account was created that way, with credentials entered by the user through the secure card.

- Create the project in the dashboard, then immediately write its projectId and the account slug as owner into app.json and push, before starting any build.

- Connect the GitHub repo through the project's GitHub settings. The authorization popup opens in a window the user holds, so the user completes the GitHub login and the Install and Authorize clicks themselves, then hands the browser back.

- Start builds from the branch name, such as main. The Git ref field rejects short commit hashes with "is not a branch, tag, or commit hash", and Expo resolves the branch to the latest commit on its own.

- Expect the free tier queue to take anywhere from about 5 to about 55 minutes before the build even starts. Say so when handing over the build link, and schedule a one shot check with `cron.add` for after the queue plus build time instead of polling.

- Treat the missing keystore warning as a risk to monitor, not a blocker. Builds can succeed without stored credentials, and if one does fail on credentials, generate a PKCS12 upload keystore locally with openssl, keep its passwords in the goal's hidden files rather than chat or memory, and upload it through the project's credentials page before rebuilding.

## Survive the login and verification loop

- Trigger the Google sign in once, then relay the exact number the verification page shows and wait for the user to tap it. Every re-trigger queues another prompt with a new number, and the user ends up chasing expired numbers, as happened three times on this project.

- Expect login state to differ per browser. Being signed in on the user's phone browser does not sign in the cloud browser, and a scheduled check may find the session gone and ask for an email code it cannot fetch. Report that plainly instead of implying the build failed.

- Keep the user's hands on the loop minimal. Prepare everything else first so the only asks are the password card, the GitHub authorization and the occasional verification tap.

## Deliver the APK

- Hand over the build details page link first and the artifact download link when the build succeeds. Artifact links expire in about 14 days, so name the expiry date.

- Expect the Expo artifact host to be slow from China. Download the APK yourself with `muse.exec` and curl, verify it with `file`, and send it as a chat attachment. Muse remote storage rejected a 102 MB APK with a 413, so do not promise that route for large builds.

- Close with the real device checks that only the user can run, such as photo capture surviving an app restart, backup export and import, and permission prompts, and collect their feedback for the next iteration.
