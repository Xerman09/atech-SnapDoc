# SnapDoc (`scanner_app`) — CamScanner & Notebloc Reverse-Engineered Improvement Plan

> **Baseline:** `v1.0.18` (Phases 1–8 + CamScanner precision foundation shipped)  
> **Architecture Guardrails:** 100% Offline-First, Zero Telemetry, Zero Cloud, Light/Dark WCAG AA, Parameterized SQLite, `zod` Validation, `dateFormat.ts`

---

## 1. Reverse-Engineering Teardown: CamScanner vs. Notebloc vs. SnapDoc (`v1.0.18`)

| Capability Pillar | CamScanner Signature | Notebloc Scanner Signature | SnapDoc `v1.0.18` Status | Target Phase |
| :--- | :--- | :--- | :--- | :--- |
| **Navigation & Speed** | 5-tab bottom bar + raised center Scan FAB + Tools Hub | Ultra-fast 1-tap share, "Apply Filter to All Pages", zero clutter | Single Home screen; full-res JS-thread filter re-render on edits | **Phase 9** |
| **Live Capture CV** | 60fps live quad tracking, stability auto-shutter, tilt/blur warnings | Fast batch capture, crisp auto-edge detection, minimal friction | Post-capture Hough detection (`expo-camera`); manual shutter / 3s timer | **Phase 10** |
| **Paper & Ink Intelligence** | Shadow/glare removal, **Erase Handwriting** (Test Paper mode), thumb removal | **Notebook ruled/grid line removal**, vibrant highlighter preservation, true aspect-ratio recovery | Magic Color flatbed whitening, Clean Bleed/Edges, Decurl, Receipt/Whiteboard/Eco presets | **Phase 11** |
| **Offline OCR & Search** | Extract Text, full-text library search, **Searchable PDF** text layer | Offline multi-language OCR per page, quick copy/share `.txt` | Not yet implemented | **Phase 12** |
| **Annotations & Forms** | Draggable/resizable signatures, stamps, highlighter, text box, redaction | Clean post-crop editing & page notes | Fixed-position Stamp & Signature, Eraser Brush | **Phase 13** |
| **Convert & Export** | To Word/Excel/PPT, PDF import/split/compress, **Target-MB compress**, PDF password | **Long-Image Stitch**, instant JPEG/PDF share, A4/Letter fit | `pdf-lib` export (A4/Letter/Fit, page range, footer #, CONFIDENTIAL watermark, SAF save) | **Phase 14** |
| **Library & Safety** | Custom folders, tags, Grid/List toggle, **Trash / Recycle Bin** | Clean folder list, smart auto-naming, non-destructive re-edit | 5 preset folders, Sort, Multi-select Merge/Delete | **Phase 15** |
| **Privacy & Backup** | Biometric + Private Vault folder, encrypted archive | Local-first privacy focus | 4-digit Keystore PIN lock (`LockScreen.tsx`) | **Phase 16** |

---

## 2. Phased Implementation Plan (Phases 9–16)

### Phase 9: Navigation Shell, Progressive Preview & Instant UX *(P0 — Start Here)*
- **9.1 Branded Bootstrap Loader (`AppLoadingScreen.tsx`):** Eliminate cold-start flicker while SQLite, encrypted preferences, and theme resolve, with retry error recovery.
- **9.2 5-Item Bottom Navigation Shell (`BottomNavBar.tsx`):** `Home`, `Files`, raised center **Scan (Camera FAB)**, `Tools` Hub, and `Settings`, auto-hidden on immersive flows.
- **9.3 Progressive Dual-Pass Preview (`imagePipeline.ts` & `CropAndEnhanceScreen.tsx`):** Cache a fast `600px` RGBA buffer during interactive preset/slider edits (`<120ms` feedback), running full-res `2000px` warp+filter only on Save.
- **9.4 Notebloc Quick-Workflow Upgrades (`DocumentDetailScreen.tsx`):** **Apply Filter to All Pages** one-tap batch action and **1-Tap Quick Share** (PDF / JPEG) directly from the document header.

### Phase 10: Live Real-Time Edge Tracking, Auto-Shutter & QR/Templates *(P0)*
- Live real-time 4-corner polygon tracking & stability auto-shutter (`react-native-vision-camera` / throttled frame fallback).
- Tilt/Horizon level indicator (`expo-sensors`) & Laplacian variance blur warning.
- Offline **QR Code & Barcode Scanner** (`QrScannerScreen.tsx`, `barcodeParser.ts`, `barcode_history` SQLite table).
- Expanded Capture Templates: **Passport Spread**, **CR-80 Card**, and **Book Mode** with live center-spine guide.

### Phase 11: Notebloc Paper Intelligence & Deep Offline CV Filters *(P1)*
- **Notebook Clean** preset (`notebook_clean`): Suppress uniform cyan/gray ruled & graph lines while preserving ink and neon highlighters.
- **True Perspective Aspect-Ratio Recovery** (`geometry.ts`): Homography focal-length aspect estimation + standard sheet ratio snaps.
- **Erase Handwriting / Test Paper** preset (`erase_handwriting`): Strip pen/pencil marks from printed worksheets.
- **Auto Corner-Finger / Thumb Masking** & **Non-Destructive Re-Edit Anytime** (preserve immutable `original_uri` + crop/filter metadata).

### Phase 12: Offline OCR, Searchable PDFs & Full-Text Search *(P1)*
- On-device offline OCR engine (`src/services/ocr/ocrService.ts`).
- Standalone **Extract Text** tool (`ExtractTextScreen.tsx`) with Copy, Select Lines, and `.txt` export.
- **Searchable PDF** invisible text layer in `pdf-lib` exports.
- SQLite `FTS5` (`page_ocr_fts`) full-text search across titles and scanned page text.

### Phase 13: Interactive Annotation Studio & Form Filling *(P2)*
- Draggable, pinch-resizable, rotatable **Signature** & **Stamp** placement.
- Non-destructive **Highlighter**, **Freehand Pen**, **Text Box** form filler, and irreversible **Blackout Redaction**.
- **Custom Tiled Watermarks** (custom text, angle, opacity, color).

### Phase 14: Offline Convert Suite, Long-Image Stitch & PDF Power Tools *(P2)*
- **Long-Image Vertical Stitch** (Notebloc-style seamless multi-page JPEG/PNG).
- **Multi-Page Collage** (2-up / 4-up A4 sheets).
- Offline **To Word (`.docx`)**, **To Excel (`.xlsx`/`.csv`)**, and **To PPT (`.pptx`)** conversion.
- **PDF Import / PDF-to-Image**, **Target-Size Compression Solver** (e.g., `< 1 MB`), **PDF Split**, and **PDF Password Protection**.

### Phase 15: Custom Folders, Grid View, Smart Naming & Recycle Bin *(P2)*
- Custom user folders (`folders` SQLite table), **Tags**, and **Pinned Favorites**.
- **Grid View / List View** toggle.
- **Trash / Recycle Bin** soft-delete with 30-day auto-purge and Restore.
- **Smart Auto-Naming** templates (`{Folder} - {Date}` / OCR title suggestion).

### Phase 16: Biometric Unlock, Private Vault & Encrypted Offline Backup *(P3)*
- **Biometric Unlock** (`expo-local-authentication`) + configurable **Auto-Lock Timeout**.
- **Locked Private Folder (Vault)** hidden from main feed until authenticated.
- **Encrypted Offline `.snapdoc` Backup & Restore** (passphrase AES-256-GCM local archive).
