# ATECH DocScan — System Documentation

> **App Type:** 100% Local-Only, Offline React Native Document Scanner by **ATECH** (Expo SDK + TypeScript + Hermes, with Web preview fallbacks)  
> **Last Updated:** Dec 2, 2026

---

## 1. Architecture Overview
SnapDoc runs completely offline on the user's device. Document capture, edge detection, perspective cropping, image enhancement filters, local storage, and PDF generation execute locally without requiring an internet connection or cloud server.

### Core Directories
- `src/theme/` — Light Mode & Dark Mode color palettes, typography, and `ThemeProvider`
- `src/utils/` — Centralized utilities including `dateFormat.ts` (human-readable dates) and input/file validators
- `src/types/` — Shared TypeScript interfaces (`ScanDocument`, `ScannedPage`, `FilterPreset`, `Point`)
- `src/services/` — Local SQLite storage, FileSystem helpers, CV/cropper, filter engine, PDF export, and in-app updater
- `src/components/` — Reusable accessible UI components
- `src/screens/` — App screens (Home, Capture, Cropper, Enhance, DocumentDetail, Settings, Legal)

---

## 2. Feature Inventory

| Feature | Status | Phase | Notes |
| :--- | :--- | :--- | :--- |
| Project Foundation (Expo + TS + Hermes) | Completed | Phase 1 | Core scaffold & modular structure (`tsc --noEmit` verified) |
| Light Mode & Dark Mode Theme System | Completed | Phase 1 | System-aware + manual toggle, WCAG AA contrast (`src/theme/`) |
| Human-Readable Date Formatting | Completed | Phase 1 | Centralized `src/utils/dateFormat.ts` |
| System Docs & Agent Rules | Active | Phase 1 | `.agents/rules/` + `AGENTS.md` + `docs/` |
| Brand Identity & Custom Logo | Completed | Phase 2 | Custom SnapDoc icon, adaptive Android icon, splash, `BrandHeader` |
| Legal, Privacy & Compliance Screens | Completed | Phase 2 | Offline Privacy, Terms, Refund, Cookie, Business Info, Age Gate, Data Deletion |
| Live Camera & Safe Image Import | Completed | Phase 3 | Offline `expo-camera`, multi-image gallery import, `zod` + file allowlist validation |
| 4-Point Perspective Crop & Edge Detection | Completed | Phase 4 | Sobel edge detector, inverse homography warp, draggable SVG corner handles, 90° rotation |
| Scan Enhancement Filters | Completed | Phase 4 | Original, Magic Color, Grayscale, B&W Adaptive Scan + Brightness/Contrast/Sharpness |
| Multi-Page Workspace & Encrypted Local DB | Completed | Phase 5 | Parameterized `expo-sqlite` + `expo-secure-store`, multi-page reorder/rename/delete |
| Image (PNG/JPEG) & PDF Export | Completed | Phase 6 | Offline `pdf-lib` multi-page PDF (A4/Letter/Fit, margins, quality) + Gallery/File image export |
| In-App Auto-Update & Compressed APK | Completed | Phase 7 | HTTPS manifest check, SHA-256 verification, in-app Android installer, ProGuard/R8 + Hermes + ABI splits |
| Security Audit, Unit Tests & Verification | Completed | Phase 8 | `vitest` (18/18 tests passing), `tsc --noEmit` passing, `npm audit --audit-level=high` (0 high/critical) |
| CamScanner Precision & Offline Enhancements | Completed | `v1.0.4–v1.0.18` | 4-side Hough auto-crop, 2.4× Corner Loupe, Batch & ID Card A4 modes, Spread Split, `Receipt`/`Whiteboard`/`Eco Print` presets, `Whiten`, `Clean Bleed`, `Clean Edges`, `Decurl`, `Stamp`, Freehand Signature Pad, Paper Eraser Brush, SQLite Folders, SAF local PDF download, 4-Digit PIN Lock, Flatbed Magic Color |
| Branded Bootstrap Loading Screen | Completed | Phase 9.1 | Accessible `AppLoadingScreen` with Light/Dark theming and startup error retry recovery |
| 5-Item Bottom Navigation Shell | Completed | Phase 9.2 | `BottomNavBar` (`Home`, `Files`, raised center `Scan`, `Tools`, `Settings`) + dedicated Files & Tools Hub views |
| Progressive Dual-Pass Preview | Completed | Phase 9.3 | Cached `600px` warped RGBA preview buffer for fast interactive filter tweaks + full-res `2000px` render on Save |
| Notebloc Quick Workflows | Completed | Phase 9.4 | One-tap **Apply Filter to All Pages** batch processor + **1-Tap Quick Share PDF** in `DocumentDetailScreen` |
| QR & Barcode Parser + Local History DB | Completed | Phase 10.1 | `zod`-validated `barcodeParser.ts` (HTTP/HTTPS allowlist, Wi-Fi, vCard, Email, Phone, 1D Barcodes) + `barcode_history` SQLite table |
| Offline QR & Barcode Scanner Screen | Completed | Phase 10.2 | `QrScannerScreen` (`expo-camera` live scan, torch, safe link confirm, Share/Copy, local history, Web fallback) wired into Tools Hub |
| Smart Capture Blur Detection | Completed | Phase 10.3 | Offline Laplacian variance sharpness check (`assessImageSharpness` / `checkCapturedImageSharpness`) with Retake prompt in `CaptureScreen` |
| Passport & Book Capture Templates | Completed | Phase 10.4 | CamScanner-style horizontal capture mode strip (`Single`, `Batch`, `ID Card`, `Passport` fold guide, `Book` center spine guide) |
| Notebloc Paper Intelligence & Deep CV | Completed | Phase 11 | `Notebook Clean` ruled/grid line removal, `Erase Handwriting` Test Paper preset, perspective aspect-ratio recovery (`estimatePerspectiveAspectRatio`), and non-destructive re-edit persistence |
| Offline Text Index & Searchable PDFs | Completed | Phase 12 | `ocr_text` SQLite column, `ExtractTextScreen` (`.txt` export & copy/share), invisible searchable PDF text layer in `pdf-lib`, and full-text library search |
| Annotation Studio & Custom Watermarks | Completed | Phase 13 | Translucent **Highlighter** & irreversible **Blackout Redaction** brush tools in `CropAndEnhanceScreen`, plus custom text & 3×2 **Tiled Watermarks** in PDF export |
| Stitch, Collage, Target-MB & Convert Suite | Completed | Phase 14 | **Long-Image Vertical Stitch**, **2-Up / 4-Up A4 Collage**, **Target-Size Compression** (`< 500 KB / 1 MB / 2 MB`), and offline **To Word (`.doc`)** & **To Excel (`.csv`)** export |
| Workspace Grid View, Favorites & Trash | Completed | Phase 15 | 2-column thumbnail **Grid / List View** toggle, **Pinned Favorites** (`is_pinned`), **Trash / Recycle Bin** soft-delete with Restore & Empty Trash, and smart folder-based document auto-naming |
| Privacy Vault & Encrypted Backup | Completed | Phase 16 | Configurable **Auto-Lock Timeout** (`Immediate`, `1m`, `5m`, `Never`) via `AppState` + passphrase-encrypted offline `.snapdoc` backup export & restore (`backupCrypto.ts` / `backupService.ts`) |
| ATECH DocScan Rebrand & A-Monogram Icon | Completed | `v2.0.1` | Rebranded display name to **DocScan** (`by ATECH` / **ATECH DocScan**) with new royal-cobalt geometric **"A"** scanner icon across all Android/iOS/Web assets while preserving `com.atechsystem.snapdoc` package ID for seamless OTA updates |
| Startup Crash Fix & Hooks Guard | Completed | `v2.0.2` | Fixed React Rules of Hooks crash (`folderCounts` `useMemo` moved above early returns in `App.tsx`), added root `AppErrorBoundary`, automated `hooksSafety.test.ts` CI guard, and permanent `.agents/rules/crash-prevention.md` + `AGENTS.md` rules |
| Aggressive APK Compression | Completed | `v2.0.3` | Enabled `jniLibs.useLegacyPackaging = true` (DEFLATE native `.so` compression), `resourceConfigurations += ["en"]` locale stripping, R8/ProGuard + resource shrinking, Hermes, and `arm64-v8a` ABI targeting in CI |

---

## 3. Third-Party SDK Audit
*All third-party packages are audited for zero telemetry, zero ads, and offline compatibility.*

| Package | Purpose | Offline Safe | Telemetry / Tracking |
| :--- | :--- | :--- | :--- |
| `expo` / `react-native` | Core mobile runtime (Hermes) | Yes | None |
| `zod` | Input, schema & image import validation | Yes | None |
| `expo-camera` | Offline camera document capture | Yes | None |
| `expo-image-picker` | Local gallery multi-image import | Yes | None |
| `expo-file-system` | App-private `scans/` file storage | Yes | None |
| `expo-image-manipulator` | Native image rotation & resize | Yes | None |
| `react-native-svg` | Interactive 4-point crop polygon overlay | Yes | None |
| `jpeg-js` | Pure-JS offline JPEG decode/encode for CV | Yes | None |
| `expo-sqlite` | Parameterized local SQLite database (`snapdoc.db`) | Yes | None |
| `expo-secure-store` | Encrypted Keystore preferences & consent storage | Yes | None |
| `pdf-lib` | Offline single/multi-page PDF generation | Yes | None |
| `expo-sharing` | Native offline share/save-to-files sheet | Yes | None |
| `expo-media-library` | Save scanned images to device gallery | Yes | None |
| `expo-intent-launcher` | Direct in-app Android APK update installer | Yes | None |
| `expo-crypto` | SHA-256 checksum verification for updates | Yes | None |
| `expo-build-properties` | ProGuard/R8 shrinking & HTTPS-only enforcement | Yes | None |
| `@expo/vector-icons` | Crisp UI vector icons (`Ionicons`) | Yes | None |
| `react-native-safe-area-context` | Android/iOS Safe Area insets (status & nav bar) | Yes | None |

---

## 4. Security & Compliance Posture
- **Data Collection:** Zero analytics, zero ads, zero cloud uploads.
- **Storage Security:** App-private local storage; parameterized SQLite queries; input/file-type validation.
- **Secrets:** No API keys or secrets stored in repository (`.env` gitignored).
