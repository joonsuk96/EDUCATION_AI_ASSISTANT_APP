# Academy Mate

Personal Android Expo SDK 58 application. Keep all UI Korean and start with no student, book, exam, product, or point data.

- Use Expo Router in src/app; keep feature and server logic outside routes.
- Read matching SDK 58 official documentation before touching Expo APIs. Install Expo modules using npx expo install.
- No real student data or credentials in source, fixtures, logs, screenshots or backups committed to Git.
- Never expose OPENAI_API_KEY or API_ACCESS_TOKEN via EXPO_PUBLIC_. App access token belongs in SecureStore.
- Preserve stable progress item IDs when renaming or reordering. Never silently drop history.
- Reward balances derive from an immutable ledger. Reversals are compensating entries; redemption is atomic and idempotent.
- Run npm run typecheck, npm run lint, npm test. Verify Android camera/TTS on an actual device separately.
- Configure native behavior through app.config.ts/config plugins; do not hand-edit generated android/ios.

- User-requested exception: explicit confirmed student deletion removes that student and their books, exams/photos, ledger and orders even with points. Preserve other students and product stock.
- Grading supports 1-8 photos per exam. Keep legacy photoUri records and v1 backups readable; preserve every page in regrading and new v2 backups.
- Production settings expose the access token, not the server URL. Use EXPO_PUBLIC_API_URL; ignore legacy saved URL overrides.
