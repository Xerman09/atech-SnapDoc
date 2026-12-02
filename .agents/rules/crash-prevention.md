# Crash Prevention & React Startup Safety Rules

## Incident Context (`v2.0.0` Launch Crash)
In `v2.0.0`, a `useMemo` hook (`folderCounts`) was placed after conditional early `return` statements (`if (initializing || bootstrapError) return ...`) in `App.tsx`. On launch, render 1 exited early during bootstrap and render 2 executed one extra hook, causing React 19 to throw `Rendered more hooks than during the previous render` and immediately crash the Android app.

## Mandatory Guardrails
1. **Strict Rules of Hooks:** NEVER place `useState`, `useEffect`, `useMemo`, `useCallback`, `useRef`, `useContext`, `useReducer`, or `useLayoutEffect` after ANY conditional `return` in `App.tsx` or any screen/component. Always declare all hooks at the very top of the component before any early return.
2. **Root Error Boundary:** Always keep `<AppErrorBoundary>` wrapping the root app tree in `App.tsx` so any unexpected runtime error renders a recoverable UI instead of force-closing the app.
3. **Preserve Package & Storage Keys:** Never change `android.package` (`com.atechsystem.snapdoc`) or existing SQLite database/table names during rebrands or upgrades, and always wrap `ALTER TABLE` migrations in `try/catch` so upgrades from older versions never crash on launch.
4. **Automated CI Gate:** `src/__tests__/hooksSafety.test.ts` MUST remain active and passing in `npm test` before every commit and release.
