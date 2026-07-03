# Avi Clash Public Technical Notes

The public client is safe to publish because it contains only app UI, guest
state, Convex function names, and local simulator code.

## Public Config

- `EXPO_PUBLIC_CONVEX_URL` is client-visible by design.
- No deploy keys, Account AV secrets, signing config, or provider credentials
  belong in this repo.
- The Expo prototype does not include Account AV runtime config. In particular,
  it does not define `ACCOUNTAV_PUBLISHABLE_KEY`,
  `ACCOUNTAV_KEYCHAIN_SERVICE`, or `ACCOUNTAV_KEYCHAIN_ACCESS_GROUP`.

## Guest Model

- `guestPlayerId` persists locally.
- Web uses `localStorage`.
- Native uses `expo-secure-store`.
- Nickname is temporary and can be changed on Home.
- Account AV can be added later without blocking guest play, but TestFlight
  login is not valid until a product-specific runbook and runtime checker exist.

## Local Simulator

The local simulator is only for development and browser/iOS smoke tests when
Convex credentials are unavailable. It mirrors the intended rules but is not a
network authority.

Convex is the authoritative multiplayer path when configured.
