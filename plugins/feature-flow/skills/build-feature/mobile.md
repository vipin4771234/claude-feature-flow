# Mobile tickets (React Native and Expo)

Extra rules for `/feature-flow:build-feature` when the profile says
`App type: mobile`. The steps stay the same; this says what "check it in the
running app" means when there is no local URL. Profile commands win over the
examples here.

## Design (step 2)

Say in the design:

- **Platforms** the ticket covers, and what differs between Android and iOS.
- **Native change or not.** A new native module, permission, config plugin or
  `app.json` change needs a new app build; everyone on the team must rebuild. A
  JavaScript-only change does not.
- **Permissions** (camera, location, notifications): when the app asks, and what
  the user sees after **denying**. Each one is an acceptance criterion.
- **Offline and slow network:** what the screen shows, and what happens to
  unsaved work.
- **Which criteria only a person with a real phone can check** (list below).

## Build (step 4)

- Install packages with `npx expo install`, so versions match the SDK.
- Never edit `android/` or `ios/` when they are generated (git-ignored). Use
  `app.json` and config plugins.
- Test screens with React Native Testing Library through what the user sees
  (text, role, label). Mock native modules at one place, not in every test.
- Give a stable `testID` to controls that UI flows tap, and an accessibility
  label to controls without text.
- Add or extend a flow in `.maestro/` for the ticket's main path. Not for every
  validation error: those belong in the faster tests.
- `EXPO_PUBLIC_*` variables are built into the app and **anyone can read them**.
  Never put a secret there.
- Reaching a local API: `localhost` on a device is the device itself. The
  Android emulator reaches the computer at `10.0.2.2`; a phone needs the
  computer's network address. Release builds block plain `http` by default.

## Verify (step 5)

After the profile's test, typecheck, lint and build commands:

1. **Find a device:** `adb devices` for Android. If there is none, ask the person to
   start an emulator or connect a phone with USB debugging. Do not install the
   Android SDK or create an Expo account for this without asking.
2. **Does it start?** Run the profile's `Device check`. For Expo:

   ```bash
   npx @expo/agent-cli smoke --android --json --screenshot <file outside the repository>
   ```

   It builds the development build if needed, opens the app and watches for
   errors. Exit code 0 passed, 20 failed, 22 could not tell. **22 is not a pass.**
   The first run can take many minutes. Use `--route` for the ticket's screen.

3. **Look at the screenshot.** The app starting without an error does not mean the
   screen is right.
4. **Check each criterion** on the device. `npx @expo/agent-cli runtime:tree` shows
   what is on screen; `runtime:tap` and `runtime:type` act on a `testID`.
   Include a full app restart where data must persist.
5. **Run the UI flows** with the profile's `UI flows` command. They need a
   **release** build installed: a development build opens Expo's launcher first.
6. `git status` must show only your changes. Remove what the tools left behind.

On iOS the same commands take `--ios` and need a Mac with Xcode. On another
system, record iOS as **not checked**.

### Only a person with a real phone can check

An emulator does not prove these. Record them as **not checked** until a person
reports the result, and say who checked and on which phone:

- live camera features (for example counting or judging a movement), microphone,
  Bluetooth and sensors;
- speed, heat and battery use, above all on the cheapest phone that must work;
- push notifications, payments and store sign-in;
- how it feels: scrolling, gestures, reading in sunlight.

For a feature that recognises something (movement, image, speech), passing tests
do not show that it is **accurate**. Ask for a target and a labelled set of real
examples, measure against it, and report the number. If there is no target, say
that accuracy was not measured.

## Pull request (step 7)

Add to the PR body: screenshots of each changed screen, the devices and system
versions used, whether teammates must rebuild, and the criteria that still need
a real phone.

The `android-build` and `android` CI jobs take much longer than `checks`. Wait for it before saying
the pull request is ready.

## Never without asking

Publishing an over-the-air update, submitting to a store, creating or using
signing keys, starting cloud builds or cloud devices (they can cost money), or
changing the application ID.
