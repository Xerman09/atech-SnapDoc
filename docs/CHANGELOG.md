# Changelog

All notable changes to **SnapDoc (`scanner_app`)** will be documented in this file.

## [2.0.3] — Dec 2, 2026
### Improved (Aggressive APK File Size Compression)
- Updated `.github/workflows/build-apk.yml` to inject `packagingOptions { jniLibs { useLegacyPackaging = true } }` (DEFLATE-compressing all native `.so` libraries inside the APK) and `resourceConfigurations += ["en"]` (stripping unused AndroidX locale tables), alongside existing R8/ProGuard, resource shrinking, Hermes, and `arm64-v8a` targeting.
- Updated release artifact naming to `atech-docscan-<version>.apk` and release titles/manifest copy to **ATECH DocScan**, and bumped version to `2.0.3` (`android.versionCode: 22`).

## [2.0.2] — Dec 2, 2026
### Fixed (Critical Launch Crash in v2.0.0 / v2.0.1)
- **Root Cause:** `folderCounts = useMemo(...)` in `App.tsx` was placed after conditional early `return` statements (`if (initializing || bootstrapError) return ...`), causing React 19 to throw `Rendered more hooks than during the previous render` immediately after startup bootstrap finished.
- Moved `folderCounts` `useMemo` above all conditional early returns in `App.tsx` so hook execution order is strictly identical on every render.
- Added root `src/components/AppErrorBoundary.tsx` wrapping `App.tsx` to catch unexpected render errors with a recoverable **Reload App** UI instead of crashing to the OS home screen.
- Added automated static guard test `src/__tests__/hooksSafety.test.ts` (runs in `npm test` and GitHub Actions CI) to block any future hook-after-early-return regression.
- Documented permanent crash-prevention rules in `.agents/rules/crash-prevention.md` and `AGENTS.md`, and bumped version to `2.0.2` (`android.versionCode: 21`).

## [2.0.1] — Dec 2, 2026
### Rebrand — ATECH DocScan & New "A" Monogram Icon
- Generated and replaced all app icons (`assets/icon.png`, `android-icon-foreground.png`, `android-icon-background.png`, `android-icon-monochrome.png`, `splash-icon.png`, `favicon.png`) with the new **ATECH DocScan** royal-cobalt geometric **"A"** document-scanner icon.
- Rebranded user-facing UI, launcher name (`DocScan`), `BrandHeader` (`DocScan / by ATECH`), `AppLoadingScreen`, `LockScreen`, `OnboardingConsentScreen`, `UpdateModal`, `CaptureScreen`, `QrScannerScreen`, PDF creator metadata, and legal documents (`ATECH DocScan` by `ATECH`).
- Preserved `android.package` (`com.atechsystem.snapdoc`) and internal SQLite/SecureStore keys so existing installations update seamlessly without data loss, and bumped version to `2.0.1` (`android.versionCode: 20`).

## [2.0.0] — Dec 2, 2026
### Release v2.0.0 — CamScanner & Notebloc Offline Suite (Phases 9–16)
- Bumped app version to `2.0.0` (`android.versionCode: 19`) in `app.json`, `package.json`, and `src/constants/legal.ts` to publish the full Phases 9–16 CamScanner & Notebloc offline suite release.

### Added (Encrypted Backup Restore)
- Added `restoreEncryptedSnapDocBackup` in `src/services/storage/backupService.ts` (`zod`-validated, MAC-verified passphrase decryption) and wired **Restore Encrypted Backup (.snapdoc)** in `src/screens/SettingsScreen.tsx` and `App.tsx`.

### Fixed (Security Audit)
- Patched transitive dependencies via `npm audit fix` (`cross-spawn`, `node-forge`, `terser`), bringing `npm audit --audit-level=high` back to **0 high/critical** vulnerabilities.

### Added (Phase 16 — Auto-Lock Timeout & Encrypted Offline .snapdoc Backup)
- Added configurable **Auto-Lock Timeout** (`immediate`, `1m`, `5m`, `never`) stored in `expo-secure-store` (`src/services/storage/securePrefs.ts`) with `AppState` background lock enforcement in `App.tsx`.
- Added authenticated passphrase-encrypted offline `.snapdoc` backup codec (`src/utils/backupCrypto.ts`) and archive exporter (`src/services/storage/backupService.ts`) wired into `src/screens/SettingsScreen.tsx`.
- Added unit tests in `src/__tests__/backupCrypto.test.ts` verifying encrypt/decrypt round-trip, wrong-passphrase rejection, and MAC tamper detection.

### Added (Phase 15 — Workspace Grid View, Pinned Favorites, Trash Recycle Bin & Smart Naming)
- Added `is_pinned` and `deleted_at` SQLite migrations + `togglePinDocument`, `softDeleteDocument`, `listTrashDocuments`, `restoreDocument`, and `emptyTrash` in `src/services/storage/database.ts` (with Web fallback).
- Added 2-column **Grid / List View** toggle, **Pin / Unpin** quick actions & star badges, and **Trash / Recycle Bin** (Restore & Empty Trash) in `App.tsx`.
- Added `formatSmartDocumentName` in `src/utils/fileValidation.ts` + unit test in `src/__tests__/fileValidation.test.ts`.

### Added (Phase 14 — Long-Image Stitch, A4 Collage, Convert Suite & Target-MB Compression)
- Added `stitchPagesVertically` (Notebloc-style seamless vertical Long Image) and `composeCollageA4Page` (2-Up / 4-Up A4 collage sheet) in `src/services/cv/imagePipeline.ts`.
- Added offline Convert Suite (`src/utils/convertHelpers.ts`, `src/services/export/convertService.ts`) for **To Word (`.doc`)**, **To Excel (`.csv`)**, and **Target-Size Compression** (`solveTargetQualityPreset`).
- Wired Long Image Stitch, A4 Collage, Target Size buttons (`< 500 KB`, `< 1 MB`, `< 2 MB`), and Offline Convert Suite into `src/screens/ExportScreen.tsx`, plus unit tests in `src/__tests__/convertHelpers.test.ts`.

### Added (Phase 13 — Interactive Annotation Studio & Custom Tiled Watermarks)
- Added translucent multiply-blend **Highlighter** (`highlightStrokes`) and irreversible opaque-black **Redaction** (`redactionStrokes`) tools in `src/services/filters/scanFilters.ts`, `src/screens/CropAndEnhanceScreen.tsx`, `src/types/scanner.ts`, and `src/services/storage/database.ts`.
- Upgraded PDF watermarking in `src/services/export/exportService.ts` and `src/screens/ExportScreen.tsx` with custom watermark text input and **Tiled Grid (3×2)** vs **Center Diagonal** layout toggle.
- Added unit tests in `src/__tests__/cvAndFilters.test.ts`.

### Added (Phase 12 — Offline Text Index, Searchable PDFs & Full-Text Search)
- Added `ocr_text` column migration, `updatePageOcrText`, and `searchDocumentIdsByOcrText` in `src/services/storage/database.ts` (with Web fallback).
- Added `src/services/ocr/ocrService.ts` (`normalizeExtractedText`, `buildSearchablePdfLines`, `exportTextToLocalFile`) and `src/screens/ExtractTextScreen.tsx` wired into `DocumentDetailScreen.tsx` and the Tools Hub.
- Upgraded `generateDocumentPdf` in `src/services/export/exportService.ts` to embed an invisible selectable text layer (`opacity: 0`) for Searchable PDFs.
- Upgraded Home/Files search in `App.tsx` to match both document titles and indexed page text, and added unit tests in `src/__tests__/ocrService.test.ts`.

### Added (Phase 11 — Notebloc Paper Intelligence & Deep Offline CV Filters)
- Added `notebook_clean` (**Notebook Clean**) preset in `src/services/filters/scanFilters.ts` to erase faint cyan/gray ruled & graph notebook lines while keeping dark ink and neon highlighters vivid.
- Added `erase_handwriting` (**Erase Ink / Test Paper**) preset to strip colored pen and pencil strokes from black-printed worksheets offline.
- Added perspective aspect-ratio recovery (`estimatePerspectiveAspectRatio` in `src/services/cv/geometry.ts`) with standard sheet ratio snapping (A4, Letter, CR-80).
- Enabled non-destructive re-editing by restoring saved `cropQuad`, `filter`, and `adjustments` when re-opening any page in `CropAndEnhanceScreen.tsx`.
- Added unit tests in `src/__tests__/cvAndFilters.test.ts`.

### Added (Phase 10.4 — Passport & Book Capture Templates + Mode Strip)
- Upgraded `src/screens/CaptureScreen.tsx` with a horizontal CamScanner-style capture mode strip (`Single`, `Batch`, `ID Card`, `Passport`, `Book`).
- Added **Passport Spread** (horizontal center-fold guide) and **Book 2-Page Spread** (vertical center-spine guide) framing overlays.

### Added (Phase 10.3 — Smart Capture Blur Detection)
- Added `computeLaplacianVariance` and `assessImageSharpness` in `src/services/cv/edgeDetector.ts` and `checkCapturedImageSharpness` in `src/services/cv/imagePipeline.ts`.
- Wired a post-capture blur warning (*"Image Looks Blurry — Retake / Keep Anyway"*) into `src/screens/CaptureScreen.tsx` and added unit test coverage in `src/__tests__/cvAndFilters.test.ts`.

### Added (Phase 10.2 — Offline QR & Barcode Scanner Screen)
- Added `src/screens/QrScannerScreen.tsx` with live `expo-camera` QR/1D barcode scanning, flashlight toggle, confirmed external link opening, Share/Copy actions, local Scan History list (with `formatRelativeDate`), and Web fallback decoder.
- Wired **QR & Barcode** into the Tools Hub and `BackHandler` in `App.tsx`.

### Added (Phase 10.1 — Offline Barcode Parser & SQLite Scan History)
- Added `src/utils/barcodeParser.ts` with `zod` validation for safe `http`/`https` URLs, Wi-Fi, vCard, Email, Phone, and 1D product barcodes (blocking unsafe URI schemes).
- Added parameterized `barcode_history` SQLite table & CRUD (`listBarcodeHistory`, `addBarcodeHistoryItem`, `deleteBarcodeHistoryItem`, `clearBarcodeHistory`) in `src/services/storage/database.ts` with Web fallback in `src/services/storage/webDbFallback.ts`.
- Added unit tests in `src/__tests__/barcodeParser.test.ts`.

### Added (Phase 9.4 — Notebloc Quick Workflows: Filter All & 1-Tap Quick Share PDF)
- Added **Apply Filter to All Pages** (`Filter All` chip + preset modal + live progress banner) in `src/screens/DocumentDetailScreen.tsx` and wired batch offline reprocessing in `App.tsx`.
- Added **1-Tap Quick Share PDF** button in the `DocumentDetailScreen` header to generate and share an A4 balanced PDF immediately without opening the full Export configurator.

### Added (Phase 9.3 — Progressive Dual-Pass Preview)
- Added `renderFastPreview`, `buildPreviewCacheKey`, and `clearPreviewCache` in `src/services/cv/imagePipeline.ts` to cache the `600px` warped RGBA buffer in memory for instant preset and slider previews without redundant disk writes.
- Updated `src/screens/CropAndEnhanceScreen.tsx` to use `renderFastPreview` during interactive editing and render full-resolution (`2000px`) output via `processScanPage` on Save.

### Added (Phase 9.2 — 5-Item Bottom Navigation Shell)
- Added `src/components/BottomNavBar.tsx` with 5 CamScanner-style navigation slots (`Home`, `Files`, raised center **Scan** camera button, `Tools`, `Settings`), full Light/Dark theme tokens, and accessible tab roles.
- Added dedicated **Files** (folder summary cards + library) and **Tools Hub** (grouped offline scan, enhance, export, and merge tools) views in `App.tsx`, auto-hiding the bottom bar on immersive full-screen flows.

### Added (Phase 9.1 — Branded Bootstrap Loader)
- Added `src/components/AppLoadingScreen.tsx` with Light/Dark theme support, SnapDoc brand framing, and graceful startup error recovery with a Retry action.
- Wired `bootstrapError` and `runBootstrap` retry handling into `App.tsx`.

### Added (Improvement Plan)
- Created `docs/IMPROVEMENT_PLAN.md` detailing the reverse-engineered CamScanner & Notebloc Scanner phased roadmap (Phases 9–16) built on top of `v1.0.18`.

## [Unreleased] — Nov 17, 2026
### Release v1.0.18 — Literal Flatbed Scan Look in Magic Color
- Upgraded `magic_color` in `src/services/filters/scanFilters.ts` with paper-cast neutralization (smoothly snapping low-chroma paper pixels to pure `255` white while deepening dark ink and boosting stamp/logo color saturation) for a literal flatbed-scanned look.
- Updated default `sharpness` (`25`) and `whitening` (`50`) in `src/screens/CropAndEnhanceScreen.tsx`.
- Added unit test in `src/__tests__/cvAndFilters.test.ts` and bumped app version to `1.0.18` (`android.versionCode: 18`).

### Release v1.0.17 — Fix Android Gallery Permissions & Messenger/WhatsApp Image Sharing
- Added `expo-media-library` plugin permissions in `app.json` so Android grants proper Gallery save access (`READ_MEDIA_IMAGES` / `saveToLibraryAsync`).
- Added **Save Pages to Gallery** directly in the PDF export view (`src/screens/ExportScreen.tsx`) so Gallery export is always 1 tap away.
- Updated `prepareExportImage` and `shareLocalFile` in `src/services/export/exportService.ts` to stage verified non-empty files in `Paths.cache/share_exports` via `copySync(..., { overwrite: true })` so `SharingFileProvider` serves valid images to Messenger and WhatsApp.
- Bumped app version to `1.0.17` (`android.versionCode: 17`).

### Release v1.0.16 — Offline 4-Digit App Lock (PIN) & Web Reverse Fix
- Added **4-Digit App Lock PIN** (`getAppPin` / `setAppPin` in `src/services/storage/securePrefs.ts`, `src/screens/LockScreen.tsx`, PIN setup modal in `src/screens/SettingsScreen.tsx`, and startup lock gate in `App.tsx`) encrypted in Android Keystore via `expo-secure-store`.
- Fixed `reversePageOrder` Web fallback in `src/services/storage/database.ts`.
- Bumped app version to `1.0.16` (`android.versionCode: 16`).

### Release v1.0.15 — Export Page Range & Reverse Page Order
- Added `src/utils/pageRange.ts` (`parsePageRange`) and a **Pages** range selector (`All` or e.g. `1-3, 5`) in `src/screens/ExportScreen.tsx` for exporting subsets of multi-page documents.
- Added `reversePageOrder` in `src/services/storage/database.ts` and a **Reverse Order** action chip in `src/screens/DocumentDetailScreen.tsx`.
- Added unit tests in `src/__tests__/pageRange.test.ts` and bumped app version to `1.0.15` (`android.versionCode: 15`).

### Release v1.0.14 — Library Sorting, Duplicate Page & Local Vault Stats
- Added **Sort** order toggle (`Newest`, `Oldest`, `A–Z`, `Pages`) in the Recent Documents header in `App.tsx`.
- Added `duplicatePage` in `src/services/storage/database.ts` and a **Duplicate Page** icon button on page cards in `src/screens/DocumentDetailScreen.tsx`.
- Added **Local Vault** document & page count summary in `src/screens/SettingsScreen.tsx`.
- Bumped app version to `1.0.14` (`android.versionCode: 14`).

### Release v1.0.13 — Multi-Document Merge, Bulk Delete & Lightbox Single-Page Share
- Added `mergeDocuments` in `src/services/storage/database.ts` and multi-select **Select / Merge / Delete** workflow on the Home library in `App.tsx`.
- Added **Share** button inside the full-screen Page Lightbox in `src/screens/DocumentDetailScreen.tsx` to share any individual page directly.
- Bumped app version to `1.0.13` (`android.versionCode: 13`).

### Release v1.0.12 — Hold-to-Compare, Lightbox Paging & PDF Page Numbers/Watermark
- Added **Hold: Compare** pill on the Enhance preview in `src/screens/CropAndEnhanceScreen.tsx` so users can press-and-hold to compare the enhanced scan against the original capture.
- Added **Prev / Next** page navigation inside the full-screen Lightbox modal in `src/screens/DocumentDetailScreen.tsx`.
- Added **Page #** (`1 / N` footer) and **CONFIDENTIAL Watermark** toggles in `src/services/export/exportService.ts` and `src/screens/ExportScreen.tsx` via offline `pdf-lib` rendering.
- Bumped app version to `1.0.12` (`android.versionCode: 12`).

## [Unreleased] — Nov 16, 2026
### Release v1.0.11 — Mobile UX Polish (Hardware Back, Lightbox Preview, Scrollable Tools & Quick Actions)
- Added Android hardware `BackHandler` navigation across all screens in `App.tsx`.
- Added pull-to-refresh (`RefreshControl`) and long-press quick action menu (`Open`, `Export`, `Delete`) on Home document cards in `App.tsx`.
- Added a full-screen **Page Lightbox Modal** when tapping any page thumbnail in `src/screens/DocumentDetailScreen.tsx` (with quick `Edit` and `Close` actions).
- Made the Enhance tools bar horizontally scrollable with comfortable pill sizing and added a **Reset** button in `src/screens/CropAndEnhanceScreen.tsx`.
- Bumped app version to `1.0.11` (`android.versionCode: 11`).

### Release v1.0.10 — Sequential Batch Crop Queue, Reusable Signature & Undo Brush
- Upgraded `App.tsx` and `src/screens/CropAndEnhanceScreen.tsx` with a sequential **Batch Crop Queue** (`queueLabel` e.g. `1/3`, `2/3`) so every page captured in Batch mode or Multi-Import goes through auto-crop and enhancement in order.
- Added persistent offline signature storage (`getSavedSignature` / `setSavedSignature` in `src/services/storage/securePrefs.ts`) so `src/components/SignatureModal.tsx` preloads your saved signature across pages and documents.
- Added an **Undo** button in `src/screens/CropAndEnhanceScreen.tsx` to undo the last interactive paper eraser brush stroke.
- Updated `docs/FEATURE_ROADMAP.md` and bumped app version to `1.0.10` (`android.versionCode: 10`).

### Release v1.0.9 — Freehand Signature Pad, Interactive Brush Eraser & Docs Sync
- Added `src/components/SignatureModal.tsx` (**Sign** modal) with a finger-drawing SVG canvas, plus `signatureStrokes` offline rasterization in `src/services/filters/scanFilters.ts`.
- Added **Interactive Paper Eraser Brush (`Brush`)** in `src/screens/CropAndEnhanceScreen.tsx` and `eraserStrokes` rasterization in `src/services/filters/scanFilters.ts` so users can manually paint out marks or fingers on any page.
- Updated `StrokeSchema` in `src/services/storage/database.ts`, synced `docs/SYSTEM_DOCS.md` and `docs/FEATURE_ROADMAP.md`, added unit tests in `src/__tests__/cvAndFilters.test.ts`, and bumped app version to `1.0.9` (`android.versionCode: 9`).

### Updated (Checklist Structure)
- Reorganized `docs/FEATURE_ROADMAP.md` into separate **Done** and **Need to Do** sections (on-device `v1.0.8` verification and optional future enhancements).

### Release v1.0.8 — Page-Curl Flattening (Decurl), Tap-to-Focus Reticle & 3s Timer Shutter
- Added **Page-Curl / Book-Curve Flattening (`Decurl`)** via sinusoidal vertical-arch compensation in `src/services/cv/geometry.ts`, wired through `src/services/cv/imagePipeline.ts`, `src/types/scanner.ts`, `src/services/storage/database.ts`, and `src/screens/CropAndEnhanceScreen.tsx`.
- Added **Tap-to-Focus Reticle** and a **3s Hands-Free Timer Shutter** (`Timer` / `3s`) with live countdown overlay in `src/screens/CaptureScreen.tsx`.
- Added unit test for `decurl` warp in `src/__tests__/cvAndFilters.test.ts`, completed all items in `docs/FEATURE_ROADMAP.md`, and bumped app version to `1.0.8` (`android.versionCode: 8`).

### Release v1.0.7 — Folders/Tags, Clean Outer Edges & Status Stamp Overlays
- Added **Folders / Tags Organization** (`General`, `Receipts`, `IDs`, `Work`, `School`) with SQLite schema migration (`folder` column + `updateDocumentFolder`) in `src/services/storage/database.ts`, `src/services/storage/webDbFallback.ts`, folder chips in `src/screens/DocumentDetailScreen.tsx`, and Home library filtering + folder badges in `App.tsx`.
- Added **Clean Edges** (`cleanMargins`) outer-margin whitening and **Status Stamp Overlays** (`PAID`, `APPROVED`, `CONFIDENTIAL`) in `src/services/filters/scanFilters.ts` and `src/screens/CropAndEnhanceScreen.tsx`.
- Expanded `FilterSchema` and `AdjustmentsSchema` in `src/services/storage/database.ts` so all presets and adjustments persist cleanly.
- Added unit tests for `cleanMargins` and `PAID` stamp rendering in `src/__tests__/cvAndFilters.test.ts`, updated `docs/FEATURE_ROADMAP.md`, and bumped app version to `1.0.7` (`android.versionCode: 7`).

### Release v1.0.6 — Despeckle/Bleed Clean, Auto-Orientation & Export Naming Preview
- Added **Despeckle & Bleed-Through Suppression (`Clean Bleed`)** in `src/types/scanner.ts`, `src/services/filters/scanFilters.ts`, and `src/screens/CropAndEnhanceScreen.tsx`.
- Added **Auto-Orientation (`Upright`)** using horizontal/vertical edge-projection variance (`shouldRotate90ForUprightText` in `src/services/cv/edgeDetector.ts`, `autoOrientImageIfNeeded` in `src/services/cv/imagePipeline.ts`, and `Upright` button in `src/screens/CropAndEnhanceScreen.tsx`).
- Added **Custom Export File Naming, Naming Templates & Live Compression Size Estimate** in `src/services/export/exportService.ts` (`estimateExportSizeKb`) and `src/screens/ExportScreen.tsx`.
- Added unit tests for `despeckle` and `shouldRotate90ForUprightText` in `src/__tests__/cvAndFilters.test.ts`, updated `docs/FEATURE_ROADMAP.md`, and bumped app version to `1.0.6` (`android.versionCode: 6`).

### Release v1.0.5 — ID Card A4 Mode, 2-Page Book Spread Split & Eco Print
- Added **ID Card / Two-Sided Scan Mode** in `src/screens/CaptureScreen.tsx` and `composeIdCardA4Page` in `src/services/cv/imagePipeline.ts` to capture Front + Back of an ID and compose both onto a single A4 page (`1240×1754`).
- Added **Book / Two-Page Spread Split (`Split 2P`)** in `src/screens/CropAndEnhanceScreen.tsx`, `splitSpreadPage` in `src/services/cv/imagePipeline.ts`, and `onSaveMultiple` in `App.tsx` to split an open two-page spread down the spine into two separate pages.
- Added **Eco Print** (`eco_print`) preset in `src/types/scanner.ts`, `src/services/filters/scanFilters.ts`, `src/screens/CropAndEnhanceScreen.tsx`, and `src/screens/DocumentDetailScreen.tsx`, plus a unit test in `src/__tests__/cvAndFilters.test.ts`.
- Updated `docs/FEATURE_ROADMAP.md` and bumped app version to `1.0.5` (`android.versionCode: 5`).

### Release v1.0.4 — Corner Magnifier Loupe, Batch Scan, Framing Grid & Scan Presets
- Added a **2.4× Corner Magnifier Loupe** with crosshair in `src/screens/CropAndEnhanceScreen.tsx` when dragging any crop corner handle.
- Added **Multi-Page Batch Scan Mode** (live page thumbnail + counter badge + `Done` action) and a toggleable **3×3 Framing Grid** in `src/screens/CaptureScreen.tsx`.
- Added **Receipt** and **Whiteboard** scan presets plus a **Whiten** (`0..100`) paper-whitening control in `src/types/scanner.ts`, `src/services/filters/scanFilters.ts`, `src/screens/CropAndEnhanceScreen.tsx`, and `src/screens/DocumentDetailScreen.tsx`.
- Added unit tests for `receipt` and `whiteboard` presets in `src/__tests__/cvAndFilters.test.ts` and updated `docs/FEATURE_ROADMAP.md`.
- Bumped app version to `1.0.4` (`android.versionCode: 4`).

## [Unreleased] — Nov 15, 2026
### Added (Feature Roadmap Documentation)
- Created `docs/FEATURE_ROADMAP.md` listing planned offline-first capture, scan-output enhancement, and PDF/organization features.

### Improved (Premium UI Upgrade)
- Added `heroBg`, `heroBorder`, `heroText`, and `heroSubtext` theme tokens in `src/theme/colors.ts` for both Light Mode and Dark Mode with WCAG AA contrast.
- Redesigned the Home screen in `App.tsx` with a full-width cobalt **Scan Document** hero card, a 3-column **Import / Enhance / Export** quick-action bar, elevated document cards with page-count pills, and a floating **Scan** action button.

### Improved (Minimized & Faster GitHub Actions CI)
- Added `concurrency` (`cancel-in-progress: true`) and `paths-ignore` (`docs/**`, `*.md`, `.agents/**`, `update-manifest.json`) in `.github/workflows/build-apk.yml` to cancel superseded runs and skip docs-only pushes.
- Added `gradle/actions/setup-gradle@v4` caching, `--build-cache`, `--prefer-offline --no-audit`, and targeted `arm64-v8a` ABI to cut APK build time and output size.

### Added (Local PDF Download)
- Added `savePdfToLocalDevice` in `src/services/export/exportService.ts` using `Directory.pickDirectoryAsync()` on Android/iOS (and direct browser download on Web) so users can save generated PDFs directly to any local device folder (e.g., Downloads) without needing the Share Sheet.
- Updated `src/screens/ExportScreen.tsx` PDF actions to provide both **Save PDF to Device** and **Share / Open PDF**.

### Release v1.0.3 — Precision Auto-Crop & CamScanner-Grade Output
- Upgraded `src/services/cv/edgeDetector.ts` from single-point quadrant scoring to multi-channel (RGB + Luma) Sobel + 1D Non-Maximum Suppression + directed 4-side Hough line voting + multi-candidate 4-side edge-support scoring + weighted least-squares line refinement, so auto-crop snaps to the document's true 4 edges rather than distracting desk/border edges.
- Upgraded `src/services/filters/scanFilters.ts` with separable morphological local-max paper background estimation (halo-free shadow removal in `Magic Color` and `Grayscale`), subtle saturation & ink contrast tuning, anti-aliased smoothstep adaptive thresholding in `B&W Scan`, and automatic subtle unsharp masking for crisp text.
- Increased auto-detect analysis width to `400px` and max warped output dimension to `1800px` in `src/services/cv/imagePipeline.ts`.
- Added unit test in `src/__tests__/cvAndFilters.test.ts` verifying document corner localization with a distracting background border strip.
- Bumped app version to `1.0.3` (`android.versionCode: 3`).

### Release v1.0.2
- Bumped app version to `1.0.2` (`android.versionCode: 2`) in `app.json`, `package.json`, and `src/constants/legal.ts` to publish the Android image-processing & file I/O fix (`Buffer` polyfill + awaited `expo-file-system` `write`/`copySync`) as an OTA/in-app update.

### Fixed (Android Document Processing & File I/O)
- Added `buffer` polyfill (`globalThis.Buffer`) in `index.ts` and `src/services/cv/imagePipeline.ts` so `jpeg-js` (`Buffer.from(...)`) works reliably in React Native Hermes on Android.
- Fixed async `expo-file-system` `File.copy` / `File.write` race conditions: switched `saveScanImageToAppStorage` in `src/services/storage/localFiles.ts` to `copySync(..., { overwrite: true })`, updated `processScanPage` in `src/services/cv/imagePipeline.ts` to `create` + `await outFile.write(new Uint8Array(encoded.data))`, and awaited `write` / `copy` in `src/services/export/exportService.ts`.
- Sanitized base64 whitespace/data-URI prefixes in `base64ToUint8Array` (`imagePipeline.ts`) and surfaced specific error details in `CropAndEnhanceScreen.tsx`'s `Processing Error` alert.

### Added (Automated In-App Update Releases)
- Bumped app version to `1.0.1` in `app.json`, `package.json`, and `src/constants/legal.ts`.
- Updated `.github/workflows/build-apk.yml` to automatically publish versioned APKs (`snapdoc-<version>.apk`) to **GitHub Releases**, compute real SHA-256 checksums, and update `update-manifest.json` on `main` (`[skip ci]`) so installed apps receive automatic in-app update popups.

### Improved (CamScanner-Grade Crop & Filter Precision)
- Fixed letterbox aspect-ratio mismatch in `CropAndEnhanceScreen.tsx` by measuring natural image dimensions via `Image.getSize()` and pinning the 4-point crop overlay directly to the rendered image bounds (`imgRect`).
- Added 3x3 Gaussian smoothing and weighted Sobel edge localization in `src/services/cv/edgeDetector.ts` to reduce desk-texture noise.
- Upgraded `Magic Color` and `B&W Scan` in `src/services/filters/scanFilters.ts` with integral-image local illumination normalization (shadow removal across uneven lighting).
- Increased working resolution to `1600px` and JPEG output quality to `94%` in `src/services/cv/imagePipeline.ts`.

### Fixed (Android Safe Area Insets)
- Installed `react-native-safe-area-context`, wrapped `App.tsx` in `<SafeAreaProvider>`, and replaced `react-native`'s `SafeAreaView` with `SafeAreaView` from `react-native-safe-area-context` across `StudioShell.tsx`, `CaptureScreen.tsx`, and `CropAndEnhanceScreen.tsx` to prevent status bar and navigation bar overlap on Android.
- Added `.agents/rules/safe-area.md` to enforce `react-native-safe-area-context` on all future screens.

### Added (Planning / Roadmap)
- Created `docs/V2_PLAN.md` documenting the SnapDoc v2.0 phased product and engineering roadmap (Phases 9–15):
  - **Phase 9:** UI/UX Navigation Shell with a 5-item bottom bar (`Home`, `Files`, raised center **Camera**, `Tools`, `Settings`).
  - **Phase 10:** App launch loading state and **QR Code & Barcode** scanner.
  - **Phases 11–15:** **ID Cards** dual-side capture, Batch/Book modes, Workspace Folders/Trash, **Extract Text** (offline OCR), offline **Convert** suite (**To Word**, **To Excel**, **To PPT**, **PDF to Image**), E-Signatures/Markup, and Privacy Vault/Local Backup.

### Fixed (Metro Resolver)
- Updated `metro.config.js` to keep `unstable_enablePackageExports` enabled for React Native 0.88 (`react-native/react-private-interface`) while routing only `tslib` to `tslib/tslib.js`.

### Fixed (CI)
- Removed `android-actions/setup-android@v3` from `.github/workflows/build-apk.yml` (which failed looking for deprecated `tools` package) so Gradle uses the pre-installed Android SDK on `ubuntu-latest`.

### Added (CI / APK Build)
- Added `.github/workflows/build-apk.yml` to automatically run `typecheck`, `test`, `expo prebuild --platform android`, and Gradle `assembleRelease` (`arm64-v8a,armeabi-v7a`, ProGuard/R8, Hermes), uploading `SnapDoc-release-apk` as a downloadable artifact.

### Added (Home Workspace & Feature Hub)
- Added `src/utils/sampleDocument.ts` to generate an offline sample tilted document for instant testing of edge detection, perspective crop, filters, and PDF/Image export.
- Upgraded `App.tsx` Home screen with a live document search bar, a 2x2 **Tools & Features** grid (`Smart Scan`, `Import Photos`, `Crop & Filters`, `PDF & Image`), quick-export buttons on document rows, and a **Try Sample Document** action.

### Fixed
- Added `update-manifest.json` at repository root and restricted `checkForInAppUpdate()` to `Platform.OS === 'android'` so Web previews do not log a 404 console error.

### Changed (UI Copy Cleanup)
- Removed technical badges and internal labels (`LOCAL` badge, `PRIVACY-FIRST ARCHITECTURE` eyebrow, internal filter slugs, and architecture jargon) across `BrandHeader.tsx`, `OnboardingConsentScreen.tsx`, `DocumentDetailScreen.tsx`, `UpdateModal.tsx`, and `legal.ts`.

### Changed (UI/UX Upgrade)
- Upgraded the visual design system (`src/theme/colors.ts`) to an **Architectural Paper (Light)** and **Obsidian Studio (Dark)** palette with WCAG AA contrast.
- Installed `@expo/vector-icons` and added `src/components/StudioShell.tsx` for responsive centered studio framing on desktop/web and full-width mobile layout.
- Redesigned `BrandHeader.tsx`, `OnboardingConsentScreen.tsx`, `App.tsx`, `SettingsScreen.tsx`, `LegalDocumentScreen.tsx`, `DocumentDetailScreen.tsx`, and `ExportScreen.tsx` with grouped hairline lists, segmented controls, crisp vector icons, and refined typographic hierarchy.

### Fixed (QA Audit)
- Added `metro.config.js` with `unstable_enablePackageExports = false` to fix Metro Web `tslib.default` (`__extends`) runtime crash.
- Fixed binary SHA-256 checksum verification in `src/services/update/inAppUpdater.ts` to use `Crypto.digest(SHA256, Uint8Array)` instead of UTF-8 string hashing.
- Added clean Web (`Platform.OS === 'web'`) fallbacks for local storage (`src/services/storage/webDbFallback.ts`, `database.ts`, `securePrefs.ts`, `localFiles.ts`), image processing (`imagePipeline.ts`), and browser PDF/Image file downloads (`exportService.ts`).

### Added
- **Phase 8: Security Audit, Unit Tests & Verification**:
  - Installed `vitest` and added `test` and `typecheck` scripts in `package.json`.
  - Added unit test suites in `src/__tests__/` covering human-readable date formatting (`dateFormat.test.ts`), file upload/import security validation (`fileValidation.test.ts`), and CV perspective warp + scan filters (`cvAndFilters.test.ts`).
  - Verified `npm audit --audit-level=high` (0 high/critical vulnerabilities), `npm run typecheck`, and `npm test` (3 files, 11/11 tests passing).

### Phase 7 (Completed)
- **Phase 7: In-App Auto-Update & Compressed APK Build**:
  - Installed `expo-intent-launcher`, `expo-crypto`, and `expo-build-properties`.
  - Built HTTPS-only in-app updater (`src/services/update/inAppUpdater.ts`) with `zod` manifest validation, SHA-256 integrity verification, and direct Android APK installation without opening an external browser.
  - Built `src/components/UpdateModal.tsx` and wired silent launch update check + manual Settings update check.
  - Configured `app.json` and `eas.json` for Hermes, ProGuard/R8 (`enableProguardInReleaseBuilds`, `enableShrinkResourcesInReleaseBuilds`), ABI splits (`arm64-v8a`, `armeabi-v7a`), and `usesCleartextTraffic: false`.

### Phase 6 (Completed)
- **Phase 6: Export Engine (Image & PDF)**:
  - Installed `pdf-lib`, `expo-sharing`, and `expo-media-library`.
  - Built offline export engine (`src/services/export/exportService.ts`) supporting single/multi-page PDFs (A4, US Letter, Fit-to-Image, margins, quality presets) and PNG/JPEG image export to device gallery or file share sheet.
  - Built `src/screens/ExportScreen.tsx` and wired Export into `DocumentDetailScreen.tsx` and `App.tsx`.

### Phase 5 (Completed)
- **Phase 5: Multi-Page Workspace & Local Encrypted Storage**:
  - Installed `expo-sqlite` and `expo-secure-store` (SDK 58 compatible).
  - Built parameterized SQLite database layer (`src/services/storage/database.ts`) with `zod` schema validation and input sanitization for documents and multi-page ordering.
  - Built encrypted preferences storage (`src/services/storage/securePrefs.ts`) for consent and theme persistence (`ThemeContext.tsx`).
  - Built `src/screens/DocumentDetailScreen.tsx` for multi-page document viewing, renaming, reordering, adding, editing, and deleting pages.

### Phase 4 (Completed)
- **Phase 4: Edge Detection, Perspective Crop & Scan Filters**:
  - Installed `expo-image-manipulator`, `react-native-svg`, and `jpeg-js`.
  - Added projective homography & bilinear perspective warp (`src/services/cv/geometry.ts`).
  - Added offline Sobel edge & 4-corner document detector (`src/services/cv/edgeDetector.ts`).
  - Added CamScanner-style pixel filter engine (`src/services/filters/scanFilters.ts`): Original, Magic Color, Grayscale, B&W Adaptive Scan, plus Brightness, Contrast, and Sharpness controls.
  - Added offline CV pipeline (`src/services/cv/imagePipeline.ts`) and interactive 4-point crop & enhancement editor (`src/screens/CropAndEnhanceScreen.tsx`).

### Phase 3 (Completed)
- **Phase 3: Document Capture & Safe Import Module**:
  - Installed `expo-camera`, `expo-image-picker`, `expo-file-system`, and `zod` (SDK 58 compatible).
  - Added strict image import validation (`src/utils/fileValidation.ts`): allowlists `jpg`/`jpeg`/`png`/`webp`, enforces 20 MB and 10,000 px limits, and sanitizes filenames.
  - Added app-private local file storage (`src/services/storage/localFiles.ts`) with full data-wipe support.
  - Added live camera capture screen (`src/screens/CaptureScreen.tsx`) with document framing guide, flash/torch toggle, camera flip, and gallery import.
  - Added multi-image gallery importer (`src/services/capture/importImages.ts`) and wired capture/import into `App.tsx` with human-readable dates.

### Phase 2 (Completed)
- **Phase 2: Brand Identity, Logo & Legal/Compliance Foundation**:
  - Generated custom **SnapDoc** app icon, adaptive Android icons, monochrome icon, splash icon, and favicon in `assets/`.
  - Added `src/components/BrandHeader.tsx` with accessible logo + wordmark.
  - Added offline legal & business documents in `src/constants/legal.ts` (Privacy Policy, Terms of Service, Refund Policy, Cookie Policy, Business Details).
  - Added `src/screens/OnboardingConsentScreen.tsx` (unchecked-by-default policy & 13+ age consent gate, zero dark patterns).
  - Added `src/screens/LegalDocumentScreen.tsx` and `src/screens/SettingsScreen.tsx` (Theme selector, Legal links, and one-tap "Delete All Local Data & Scans").

### Phase 1 (Completed)
- **Phase 1 Initialization**:
  - Created Antigravity workspace agent rules in `.agents/rules/system-documentation.md`, `.agents/rules/date-formatting.md`, and `AGENTS.md`.
  - Created `docs/SYSTEM_DOCS.md` and `docs/CHANGELOG.md` for ongoing feature and change tracking.
  - Initialized React Native (Expo SDK 58 + TypeScript) project structure in `scanner_app`.
  - Implemented Light Mode & Dark Mode `ThemeProvider` (`src/theme/colors.ts`, `src/theme/ThemeContext.tsx`) with WCAG AA palettes and updated `app.json` (`userInterfaceStyle: "automatic"`, name `"SnapDoc"`).
  - Implemented centralized human-readable date utilities (`src/utils/dateFormat.ts`) and shared scanner types (`src/types/scanner.ts`).
  - Hardened `.gitignore` to exclude `.env` and `.env.*` secret files.
