# Avi Clash

Avi Clash is a technical multiplayer prototype for Apps AV. It is a guest-first
Expo app for iOS and web with nine realtime micro-challenge rounds hosted by
Avi.

## Included

- Expo universal app for iOS and web.
- Guest nickname and persisted `guestPlayerId`.
- 2 player and 4 player matchmaking UI.
- Bot fill after 10 seconds.
- Nine-round match flow with:
  - Luz Verde
  - Stop Perfecto
  - Secuencia
- Final scoreboard and debug panel.
- Convex realtime client integration through `EXPO_PUBLIC_CONVEX_URL`.
- Local deterministic simulator fallback for development when Convex config is
  not available.

## Not Included

- Account AV login.
- Paid providers.
- Production deploy commands.
- App Store release.
- Private credentials or private deployment config.
- Final approved Avi visual assets.

The current identity model is intentionally guest-first. The app persists a
local `guestPlayerId` and does not show a broken sign-in path. Account AV can be
added later only after an Expo/native runbook defines the provider, keychain,
`/v1/me`, and TestFlight runtime checks.

The current Avi host is a public placeholder drawn with React Native views using
Apps AV brand anchors. It does not copy private Avi image assets.

## Install

```bash
cd public/avi-clash
vp install
```

## Run Web

```bash
vp run web
```

Open the local Expo web URL printed by the command. The default script requests
port `8097`.

## Run iOS

Start with Expo Go first:

```bash
cd public/avi-clash
vp run start
```

Then press `i` in the Expo terminal or scan the QR code with Expo Go. A custom
native build should not be required for this prototype.

This prototype is guest-only on iOS/Expo. A TestFlight build must not claim
Account AV login until the private runbook adds the required signed-runtime
configuration and checks.

## Verify Locally

```bash
vp run verify
vp run build:web
```

`vp run verify` typechecks the public app and runs a full nine-round 4P bot
match simulation. `vp run build:web` exports the web bundle to `dist/`.

## Convex Realtime

Set a public Convex URL before starting Expo:

```bash
EXPO_PUBLIC_CONVEX_URL=https://your-dev-deployment.convex.cloud vp run web
```

The Convex functions live privately in:

```text
private/avalsys-suite/convex/aviClash.ts
```

Deployment, namespace creation, preview deploy, and TestFlight are controlled by
private AVALSYS runbooks and credentials. This public repo intentionally does
not include those commands.

## Web vs iOS Test

1. Deploy or configure the Avi Clash Convex functions through the private
   runbook.
2. Start web and iOS with the same `EXPO_PUBLIC_CONVEX_URL`.
3. Enter different nicknames.
4. Start the same 2P or 4P mode before the bot timeout.
5. Verify both clients enter the same match id in the debug panel.

Without Convex config, each device uses its own local simulator and cannot
match across devices.
