---
description: ORIANA Academy App deployment workflow (Firebase Hosting) and Android/iOS PWA invariants.
---

# ORIANA Academy App Workspace Rules

## Automatic Firebase Hosting Deployment After Updates
- Whenever web or PWA code in this workspace is updated, automatically verify (`npx tsc --noEmit`), build (`npm run build`), and deploy to Firebase Hosting without asking the user to run deploy commands manually:
  ```powershell
  npm run build
  npx -y firebase-tools deploy --only hosting --project clava-academy-c1040
  ```
- Live Hosting URL: `https://clava-academy-c1040.web.app`
- Prefer `npx -y firebase-tools deploy --only hosting --project clava-academy-c1040` over the `firebase_deploy` MCP tool when global `firebase` CLI is not installed on PATH (it reuses the authenticated session in `$env:USERPROFILE\.config\configstore\firebase-tools.json` and surfaces full logs).
- Do **not** deploy web/PWA updates to Netlify (`*.netlify.app`) as the primary host unless the user explicitly asks; `netlify.app` times out on the user's network.

## Android Capacitor vs. iOS PWA Invariants
- Keep `android/` native bridge callbacks (`window.Android`, `window.setAndroidToken`, `confirmOtaLoaded`, `requestBiometricAuth`) intact and gate platform-specific UI/flows using `utils/pwa.ts` (`isAndroidNative`, `isIOS`, `isStandalonePWA`, `canRequestWebPush`).
- Never auto-call `Notification.requestPermission()` inside `useEffect` on iOS; Safari 16.4+ PWA requires a direct user click gesture.
- Never show Android `.apk` download/update prompts (`checkForGitHubUpdate`) on non-Android web/iOS sessions.
- Keep `firebase.json` Hosting headers intact (`Cache-Control: no-cache, no-store, must-revalidate` for `/firebase-messaging-sw.js` and `Content-Type: application/manifest+json; charset=utf-8` for `/manifest.webmanifest`).
