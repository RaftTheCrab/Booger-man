# Cross-platform mobile (Expo / React Native)

**Pick when:** expo, react native, `app.json` / `app.config.ts`, expo-router, `npx expo`, metro, eas, "mobile app both android and ios", capacitor, ionic, "phone app".
Flutter (Dart) -> `tools/dart.md`. Native Android -> `tools/android.md`. Native iOS -> `tools/ios.md`.

## Check tools
`node --version` (LTS) · `npx expo --version` · `npx expo-doctor` · `npx tsc --version`
Devices need real toolchains: Android SDK + emulator for `--android`, Xcode on macOS for `--ios`, a browser for `--web`, Expo Go on a physical phone for quick checks.

## Shape
- Expo Router (default template): routes are files under `app/` — `app/_layout.tsx` (root stack/providers), `app/(tabs)/_layout.tsx` (tabs), `app/(tabs)/index.tsx`, `app/item/[id].tsx` (dynamic). Non-route code in `components/`, `hooks/`, `lib/`, `constants/`.
- Config in `app.json` / `app.config.ts`: name, slug, scheme (deep links), icons, splash, `ios.infoPlist` usage strings, `android.permissions`, `plugins` for native modules.
- New app: `npx create-expo-app@latest <name>` (TypeScript template). Run it from the repo root only when the repo IS the app; if it creates a nested `.git`, remove that nested folder — the outer repo owns versioning.
- Install packages with `npx expo install <pkg>` (picks SDK-compatible versions), never plain `npm install` for Expo packages.
- Bare React Native repo (`android/` + `ios/` folders exist): follow the RN CLI setup (`npx react-native start`, Gradle/Xcode as in `tools/android.md` / `tools/ios.md`).

## Native module vs pure JS
- Default: pure JS/TS + Expo SDK modules — `expo-camera`, `expo-location`, `expo-notifications`, `expo-secure-store`, `expo-sqlite`, `expo-network`, `expo-haptics`, `expo-image-picker`, `expo-file-system`.
- Need a library without a config plugin or custom native code (widgets, background services, Bluetooth) -> that needs a **dev build** (`npx expo run:android` / `npx expo run:ios` or EAS Build), not Expo Go. Say so before writing code that depends on it.
- Never hand-edit `android/` or `ios/` folders in a managed Expo app; configure through config plugins.

## Commands
Dev: `npx expo start` · web preview `npx expo start --web --port 3000` · `npx expo start -c` (clear Metro cache)
Type check / lint: `npx tsc --noEmit` · `npx expo lint`
Tests: `npx jest` / `npm test` (jest-expo)
Doctor: `npx expo-doctor` · deps check `npx expo install --check`
Build export check (no device needed): `npx expo export --platform web` (must finish clean)
Native builds (need accounts/credentials — ask first): `npx eas-cli build --profile preview` · OTA `npx eas-cli update --branch preview` · store submit `npx eas-cli submit`
Debug: Metro logs in the terminal + React Native DevTools (`j` in the Expo CLI); `console.log` in components shows in Metro output.

## Rules that prevent bugs
- Navigation: Expo Router stacks/tabs; keep params typed (`useLocalSearchParams<{ id: string }>()`); Android hardware back follows the stack automatically — don't add custom back handlers unless needed.
- Safe areas: `useSafeAreaInsets()` or `SafeAreaView` from `react-native-safe-area-context`; bottom tabs/sheets respect insets; `StatusBar` style matches the theme.
- Touch targets: `Pressable` with visible pressed state + `hitSlop` to at least 44x44pt; icon-only buttons need `accessibilityLabel` + `accessibilityRole="button"`.
- Lists: `FlatList` / `FlashList` with `keyExtractor` and stable ids; never `.map()` hundreds of rows inside a `ScrollView`.
- Text scales: allow `allowFontScaling` (default on), no fixed-height text containers, test at large font size; `useWindowDimensions()` for responsive layout, never `Dimensions.get` at module load.
- Theme: `useColorScheme()` + theme tokens shared with web (`constants/theme.ts` or repo's system); no one-off colors in components; dark mode checked on both.
- Keyboard: forms inside `KeyboardAvoidingView` (behavior differs iOS/Android) or scrollable content; dismiss keyboard on submit.
- Permissions: declare usage strings in `app.json` (`ios.infoPlist.NSCameraUsageDescription`, `android.permissions: ["CAMERA"]`); request at point of use with the expo module (`Camera.requestCameraPermissionsAsync()`), handle denied + "can ask again" with a Settings link; notifications need POST_NOTIFICATIONS runtime prompt on Android 13+.
- Network: base URL from `EXPO_PUBLIC_API_URL` (visible in bundle — never put secrets in `EXPO_PUBLIC_*` or any client code). `fetch` with `AbortSignal.timeout`, check `res.ok`, retry idempotent GETs with backoff.
- Offline: TanStack Query (or repo's cache lib) for cache + retries; persist query cache to `AsyncStorage`/`expo-sqlite` if the app must work offline; optimistic mutation + rollback on error; `@react-native-community/netinfo` for the offline banner.
- Tokens: `expo-secure-store` (Keychain/Keystore). Never `AsyncStorage` for tokens; never log tokens.
- Motion: Reanimated/Animated, respect `AccessibilityInfo.isReduceMotionEnabled()`; transitions 150-300ms, transform/opacity only.
- Images: `expo-image` / `Image` with explicit aspect ratio + `contentFit="cover"`; assets in `assets/` referenced through `require`, no remote hotlinks without a fallback.
- OTA policy: EAS Update ships JS/assets only; any native dependency or permission change requires a new native build AND bumping `runtimeVersion` so old builds don't receive incompatible JS.

## Patterns
```tsx
// app/(tabs)/items.tsx
import { useQuery } from "@tanstack/react-query";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function Items() {
  const insets = useSafeAreaInsets();
  const q = useQuery({ queryKey: ["items"], queryFn: fetchItems, retry: 2 });
  if (q.isLoading) return <ActivityIndicator accessibilityLabel="Loading items" />;
  if (q.isError) return <Retry onPress={() => q.refetch()} message="Couldn't load items" />;
  return (
    <FlatList
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 16 }}
      data={q.data}
      keyExtractor={(it) => it.id}
      renderItem={({ item }) => (
        <Pressable accessibilityRole="button" onPress={() => open(item.id)} hitSlop={8}>
          <Text style={{ fontSize: 16 }}>{item.title}</Text>
        </Pressable>
      )}
    />
  );
}
```
```ts
// lib/api.ts
const BASE = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

export async function fetchItems(): Promise<Item[]> {
  const res = await fetch(`${BASE}/v1/items`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`GET /v1/items -> HTTP ${res.status}`);
  return (await res.json()) as Item[];
}
```
```ts
// 400ms retry with backoff for idempotent GETs
export async function getJson<T>(url: string, tries = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (res.status >= 500 || res.status === 429) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { fatal: true });
      return (await res.json()) as T;
    } catch (e) {
      last = e;
      if ((e as { fatal?: boolean }).fatal) break;
      await new Promise((r) => setTimeout(r, 400 * 2 ** i));
    }
  }
  throw last instanceof Error ? last : new Error("request failed");
}
```

## Gotchas
- Expo Go cannot load custom native modules; a plugin in `app.json` needs a dev build.
- SDK upgrade churn: `npx expo install --fix` aligns packages after upgrading `expo`; React Native version is pinned by the Expo SDK.
- Web is not mobile: `Alert.alert` does nothing useful on web, shadows and `Pressable` hover differ; guard with `Platform.OS === "web"` or custom modals.
- Metro cache weirdness (module not found after install): `npx expo start -c`.
- `async` in `useEffect` needs an inner function + cancel flag; prefer React Query or an `AbortController`.
- `KeyboardAvoidingView` needs `behavior="padding"` on iOS and often nothing/`height` on Android; test both.
- `FlatList` inside `ScrollView` breaks virtualization — use `ListHeaderComponent` instead.
- Simulator/emulator unavailable on the machine: verify on web (390px viewport) and tests, and state the native gap plainly.
- App Store / Play review: permissions must have usage strings + in-app explanation; account creation requires account deletion; privacy manifest (iOS) for tracking SDKs.

## Tests
- jest-expo + `@testing-library/react-native`: render a screen with mocked fetch/query client, assert loading -> data -> error states, press retry.
- Pure logic (formatters, reducers, validators) unit-tested directly.
- Both themes: render with `useColorScheme` mocked to `dark` and `light`.

## Done means
- `npx tsc --noEmit` clean
- `npx expo-doctor` passes (or issues named), test command passes
- app actually rendered: web preview at phone width (390px) checked in browser, or simulator/Expo Go run; if neither is available, state it
- report commands + results
