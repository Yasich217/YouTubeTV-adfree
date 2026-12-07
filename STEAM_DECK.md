# Steam Deck build

This branch packages the current WebOS feature set as a native Linux Electron
application for Steam Deck Game Mode. It includes SponsorBlock, Return YouTube
Dislike, UI tweaks, shortcuts, independent original/translation volume and
Yandex voice-over translation with local audio playback.

## Build

```sh
npm ci
npm test
npm run build:linux
```

The renderer is vendored from Yasich217/youtube-webos commit
`4e58f20284b6b920caf07859f52fea85c6f30a78` (modern build). To refresh it,
build that project with `npm ci && npm run build:modern`, copy
`dist/webOSUserScripts/userScript.js` to `build/webos-renderer.js` and update
the digest in `build/copy-webos-renderer.cjs`.

The unpacked application is written to `dist/linux-unpacked`. The Steam
shortcut must launch `youtube-tv --no-sandbox -kiosk` directly; Proton is not
used.

## Steam Input bindings

The layout in `steam-input/controller_neptune.vdf` assigns:

- L4: F12, toggle DevTools
- R4: F10, open or close the WebOS-style customization panel
- L5: F9, toggle voice-over translation for the current video
- R5: F5, reload YouTube

## Voice-over token

The packaged application stores the OAuth secret outside the application at:

```text
~/.config/YouTube TV/vot/secrets/yandex-oauth.json
```

The file is created with mode `0600`, and its parent directories use `0700`.
It therefore survives application replacement without being included in the
build or Git history.

The Translation settings tab can also open a temporary pairing session. Its
QR code exposes a short-lived LAN URL protected by a random secret and a
one-time code. The permanent status/control APIs remain bound to loopback, and
neither status responses nor logs contain the OAuth token.

## Runtime services

Electron starts and stops three loopback-only services with the application:

- `127.0.0.1:8766`: translation proxy
- `127.0.0.1:8767`: desktop audio controller
- `127.0.0.1:8768`: token and pairing controller

The translation request retry schedule is bounded. Request failures retry
after 5 and 30 seconds and then stop until a relevant state change or a
manual retry, avoiding the previous endless error loop.
