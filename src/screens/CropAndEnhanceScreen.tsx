import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Polygon, Polyline } from 'react-native-svg';
import { SignatureModal } from '../components/SignatureModal';
import {
  autoDetectNormalizedQuad,
  autoOrientImageIfNeeded,
  clearPreviewCache,
  processScanPage,
  renderFastPreview,
  rotateImage90,
  splitSpreadPage,
} from '../services/cv/imagePipeline';
import { getDefaultCropQuad } from '../services/cv/geometry';
import { useTheme } from '../theme/ThemeContext';
import {
  AdjustmentSettings,
  CropQuad,
  FilterPreset,
  StampPreset,
} from '../types/scanner';

interface CropAndEnhanceScreenProps {
  initialUri: string;
  initialQuad?: CropQuad;
  initialFilter?: FilterPreset;
  initialAdjustments?: AdjustmentSettings;
  queueLabel?: string;
  onSave: (result: {
    originalUri: string;
    processedUri: string;
    cropQuad: CropQuad;
    filter: FilterPreset;
    adjustments: AdjustmentSettings;
  }) => void;
  onSaveMultiple?: (
    results: Array<{
      originalUri: string;
      processedUri: string;
      cropQuad: CropQuad;
      filter: FilterPreset;
      adjustments: AdjustmentSettings;
    }>
  ) => void;
  onCancel: () => void;
}

type CornerKey = keyof CropQuad;

const FILTER_OPTIONS: { id: FilterPreset; label: string }[] = [
  { id: 'original', label: 'Original' },
  { id: 'magic_color', label: 'Magic Color' },
  { id: 'notebook_clean', label: 'Notebook' },
  { id: 'erase_handwriting', label: 'Erase Ink' },
  { id: 'receipt', label: 'Receipt' },
  { id: 'whiteboard', label: 'Whiteboard' },
  { id: 'eco_print', label: 'Eco Print' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'bw_scan', label: 'B&W Scan' },
];

const DEFAULT_ADJUSTMENTS: AdjustmentSettings = {
  brightness: 0,
  contrast: 0,
  sharpness: 25,
  whitening: 50,
  despeckle: false,
  cleanMargins: false,
  decurl: false,
  stamp: 'none',
  signatureStrokes: [],
  eraserStrokes: [],
};

const STAMP_CYCLE: StampPreset[] = ['none', 'PAID', 'APPROVED', 'CONFIDENTIAL'];

const LOUPE_SIZE = 112;
const LOUPE_ZOOM = 2.4;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function CropAndEnhanceScreen({
  initialUri,
  initialQuad,
  initialFilter,
  initialAdjustments,
  queueLabel,
  onSave,
  onSaveMultiple,
  onCancel,
}: CropAndEnhanceScreenProps) {
  const { colors } = useTheme();
  const [sourceUri, setSourceUri] = useState(initialUri);
  const [processedUri, setProcessedUri] = useState<string | null>(null);
  const [step, setStep] = useState<'crop' | 'enhance'>('crop');
  const [quad, setQuad] = useState<CropQuad>(
    () => initialQuad ?? getDefaultCropQuad(1, 1, 0.08)
  );
  const [filter, setFilter] = useState<FilterPreset>(initialFilter ?? 'magic_color');
  const [adjustments, setAdjustments] = useState<AdjustmentSettings>(
    initialAdjustments
      ? { ...DEFAULT_ADJUSTMENTS, ...initialAdjustments }
      : DEFAULT_ADJUSTMENTS
  );
  const [busy, setBusy] = useState(false);
  const [activeCorner, setActiveCorner] = useState<CornerKey | null>(null);
  const [brushTool, setBrushTool] = useState<'none' | 'eraser' | 'highlight' | 'redact'>('none');
  const brushToolRef = useRef(brushTool);
  brushToolRef.current = brushTool;
  const [comparingOriginal, setComparingOriginal] = useState(false);
  const [liveEraserStroke, setLiveEraserStroke] = useState<{ x: number; y: number }[]>([]);
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [boxSize, setBoxSize] = useState({ width: 300, height: 400 });
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);

  const imgRect = useMemo(() => {
    if (!naturalSize || naturalSize.width <= 0 || naturalSize.height <= 0) {
      return { left: 0, top: 0, width: boxSize.width, height: boxSize.height };
    }
    const scale = Math.min(
      boxSize.width / naturalSize.width,
      boxSize.height / naturalSize.height
    );
    const width = naturalSize.width * scale;
    const height = naturalSize.height * scale;
    return {
      left: (boxSize.width - width) / 2,
      top: (boxSize.height - height) / 2,
      width,
      height,
    };
  }, [boxSize, naturalSize]);

  const imgRectRef = useRef(imgRect);
  imgRectRef.current = imgRect;

  const quadRef = useRef(quad);
  quadRef.current = quad;

  useEffect(() => {
    let active = true;
    Image.getSize(
      sourceUri,
      (w, h) => {
        if (active && w > 0 && h > 0) setNaturalSize({ width: w, height: h });
      },
      () => {
        if (active) setNaturalSize(null);
      }
    );
    if (initialQuad && sourceUri === initialUri) {
      setQuad(initialQuad);
      return () => {
        active = false;
      };
    }
    setBusy(true);
    autoDetectNormalizedQuad(sourceUri)
      .then((detected) => {
        if (active) setQuad(detected);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [sourceUri]);

  const handleBoxLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setBoxSize({ width, height });
    }
  };

  const makeCornerResponder = (corner: CornerKey) => {
    let startPoint = { x: 0, y: 0 };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startPoint = { ...quadRef.current[corner] };
        setActiveCorner(corner);
      },
      onPanResponderMove: (_, gesture) => {
        const w = Math.max(1, imgRectRef.current.width);
        const h = Math.max(1, imgRectRef.current.height);
        const nextX = clamp01(startPoint.x + gesture.dx / w);
        const nextY = clamp01(startPoint.y + gesture.dy / h);
        setQuad((prev) => ({
          ...prev,
          [corner]: { x: nextX, y: nextY },
        }));
      },
      onPanResponderRelease: () => {
        setActiveCorner(null);
      },
      onPanResponderTerminate: () => {
        setActiveCorner(null);
      },
    });
  };

  const responders = useMemo(
    () => ({
      topLeft: makeCornerResponder('topLeft'),
      topRight: makeCornerResponder('topRight'),
      bottomRight: makeCornerResponder('bottomRight'),
      bottomLeft: makeCornerResponder('bottomLeft'),
    }),
    []
  );

  const adjustmentsRef = useRef(adjustments);
  adjustmentsRef.current = adjustments;
  const filterRef = useRef(filter);
  filterRef.current = filter;

  const eraserResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          const { locationX, locationY } = e.nativeEvent;
          const nx = clamp01(locationX / Math.max(1, imgRectRef.current.width));
          const ny = clamp01(locationY / Math.max(1, imgRectRef.current.height));
          setLiveEraserStroke([{ x: nx, y: ny }]);
        },
        onPanResponderMove: (e) => {
          const { locationX, locationY } = e.nativeEvent;
          const nx = clamp01(locationX / Math.max(1, imgRectRef.current.width));
          const ny = clamp01(locationY / Math.max(1, imgRectRef.current.height));
          setLiveEraserStroke((prev) => [...prev, { x: nx, y: ny }]);
        },
        onPanResponderRelease: () => {
          setLiveEraserStroke((stroke) => {
            if (stroke.length > 0) {
              const tool = brushToolRef.current;
              const cur = adjustmentsRef.current;
              const nextAdj: AdjustmentSettings =
                tool === 'highlight'
                  ? { ...cur, highlightStrokes: [...(cur.highlightStrokes ?? []), stroke] }
                  : tool === 'redact'
                    ? { ...cur, redactionStrokes: [...(cur.redactionStrokes ?? []), stroke] }
                    : { ...cur, eraserStrokes: [...(cur.eraserStrokes ?? []), stroke] };
              setAdjustments(nextAdj);
              runProcessing(filterRef.current, nextAdj);
            }
            return [];
          });
        },
      }),
    []
  );

  useEffect(() => {
    return () => {
      clearPreviewCache();
    };
  }, []);

  const runProcessing = async (
    nextFilter = filter,
    nextAdjustments = adjustments
  ) => {
    setBusy(true);
    try {
      const res = await renderFastPreview(
        sourceUri,
        quad,
        nextFilter,
        nextAdjustments
      );
      setProcessedUri(res.uri);
      setStep('enhance');
    } catch (err) {
      const detail = err instanceof Error && err.message ? `\n\n${err.message}` : '';
      Alert.alert('Processing Error', `Could not process the document image.${detail}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveFullRes = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const fullRes = await processScanPage(sourceUri, quad, filter, adjustments);
      clearPreviewCache();
      onSave({
        originalUri: sourceUri,
        processedUri: fullRes.uri,
        cropQuad: quad,
        filter,
        adjustments,
      });
    } catch (err) {
      const detail = err instanceof Error && err.message ? `\n\n${err.message}` : '';
      Alert.alert('Save Error', `Could not save full-resolution scan.${detail}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRotate = async (dir: 'left' | 'right') => {
    if (busy) return;
    setBusy(true);
    try {
      const rotated = await rotateImage90(sourceUri, dir);
      setSourceUri(rotated.uri);
      setProcessedUri(null);
      setStep('crop');
    } catch {
      Alert.alert('Rotation Error', 'Could not rotate image.');
    } finally {
      setBusy(false);
    }
  };

  const polygonPoints = [
    `${quad.topLeft.x * imgRect.width},${quad.topLeft.y * imgRect.height}`,
    `${quad.topRight.x * imgRect.width},${quad.topRight.y * imgRect.height}`,
    `${quad.bottomRight.x * imgRect.width},${quad.bottomRight.y * imgRect.height}`,
    `${quad.bottomLeft.x * imgRect.width},${quad.bottomLeft.y * imgRect.height}`,
  ].join(' ');

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Pressable
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel="Cancel document editing"
          style={[styles.headerBtn, { borderColor: colors.border }]}
        >
          <Text style={[styles.headerBtnText, { color: colors.textSecondary }]}>Cancel</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
          {queueLabel
            ? `${step === 'crop' ? 'Crop' : 'Enhance'} (${queueLabel})`
            : step === 'crop'
              ? 'Adjust Corners'
              : 'Enhance Scan'}
        </Text>
        <Pressable
          onPress={() => {
            if (step === 'crop') {
              void runProcessing();
            } else if (processedUri) {
              void handleSaveFullRes();
            }
          }}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={step === 'crop' ? 'Apply perspective crop' : 'Save scanned page'}
          style={[styles.headerPrimaryBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.headerPrimaryText, { color: colors.primaryText }]}>
            {step === 'crop' ? 'Next' : 'Save'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.previewArea} onLayout={handleBoxLayout}>
        <Image
          source={{
            uri:
              step === 'enhance' && processedUri && !comparingOriginal
                ? processedUri
                : sourceUri,
          }}
          style={styles.previewImage}
          resizeMode="contain"
          accessibilityLabel={
            step === 'crop'
              ? 'Captured document with adjustable crop corners'
              : 'Enhanced scanned document preview'
          }
        />

        {step === 'crop' ? (
          <View
            style={{
              position: 'absolute',
              left: imgRect.left,
              top: imgRect.top,
              width: imgRect.width,
              height: imgRect.height,
            }}
          >
            <Svg width={imgRect.width} height={imgRect.height}>
              <Polygon
                points={polygonPoints}
                fill="rgba(96, 165, 250, 0.16)"
                stroke="#60A5FA"
                strokeWidth={2.5}
              />
            </Svg>

            {(['topLeft', 'topRight', 'bottomRight', 'bottomLeft'] as CornerKey[]).map(
              (corner) => {
                const pt = quad[corner];
                return (
                  <View
                    key={corner}
                    {...responders[corner].panHandlers}
                    accessible
                    accessibilityRole="adjustable"
                    accessibilityLabel={`Drag ${corner} crop handle`}
                    style={[
                      styles.handle,
                      {
                        left: pt.x * imgRect.width - 14,
                        top: pt.y * imgRect.height - 14,
                        borderColor: colors.primary,
                      },
                    ]}
                  />
                );
              }
            )}
          </View>
        ) : null}

        {step === 'enhance' && brushTool !== 'none' ? (
          <View
            {...eraserResponder.panHandlers}
            style={{
              position: 'absolute',
              left: imgRect.left,
              top: imgRect.top,
              width: imgRect.width,
              height: imgRect.height,
            }}
          >
            <Svg width={imgRect.width} height={imgRect.height}>
              {liveEraserStroke.length > 0 ? (
                <Polyline
                  points={liveEraserStroke
                    .map((p) => `${p.x * imgRect.width},${p.y * imgRect.height}`)
                    .join(' ')}
                  fill="none"
                  stroke={
                    brushTool === 'highlight'
                      ? 'rgba(250, 204, 21, 0.55)'
                      : brushTool === 'redact'
                        ? '#000000'
                        : '#FFFFFF'
                  }
                  strokeWidth={brushTool === 'highlight' ? 22 : 18}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}
            </Svg>
          </View>
        ) : null}

        {step === 'crop' && activeCorner ? (() => {
          const pt = quad[activeCorner];
          const cx = pt.x * imgRect.width;
          const cy = pt.y * imgRect.height;
          const placeRight = pt.x < 0.5;
          return (
            <View
              pointerEvents="none"
              style={[
                styles.loupeWrap,
                placeRight ? { right: 14 } : { left: 14 },
                { borderColor: colors.accent },
              ]}
            >
              <Image
                source={{ uri: sourceUri }}
                resizeMode="cover"
                style={{
                  position: 'absolute',
                  width: imgRect.width * LOUPE_ZOOM,
                  height: imgRect.height * LOUPE_ZOOM,
                  left: LOUPE_SIZE * 0.5 - cx * LOUPE_ZOOM,
                  top: LOUPE_SIZE * 0.5 - cy * LOUPE_ZOOM,
                }}
              />
              <View style={styles.loupeCrossH} />
              <View style={styles.loupeCrossV} />
            </View>
          );
        })() : null}

        {step === 'enhance' && processedUri ? (
          <Pressable
            onPressIn={() => setComparingOriginal(true)}
            onPressOut={() => setComparingOriginal(false)}
            accessibilityRole="button"
            accessibilityLabel="Press and hold to compare with original image"
            style={styles.comparePill}
          >
            <Text style={styles.comparePillText}>
              {comparingOriginal ? 'ORIGINAL' : 'Hold: Compare'}
            </Text>
          </Pressable>
        ) : null}

        {busy ? (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={styles.loadingText}>Processing scan...</Text>
          </View>
        ) : null}
      </View>

      {step === 'crop' ? (
        <View style={[styles.toolbar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          <Pressable
            onPress={() => handleRotate('left')}
            accessibilityRole="button"
            accessibilityLabel="Rotate left 90 degrees"
            style={[styles.toolBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.toolText, { color: colors.textPrimary }]}>Rotate L</Text>
          </Pressable>
          <Pressable
            onPress={() => handleRotate('right')}
            accessibilityRole="button"
            accessibilityLabel="Rotate right 90 degrees"
            style={[styles.toolBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.toolText, { color: colors.textPrimary }]}>Rotate R</Text>
          </Pressable>
          <Pressable
            onPress={async () => {
              if (busy) return;
              setBusy(true);
              try {
                const res = await autoOrientImageIfNeeded(sourceUri);
                if (res.rotated) {
                  setSourceUri(res.uri);
                  setProcessedUri(null);
                  setStep('crop');
                } else {
                  Alert.alert('Orientation', 'Document already appears upright.');
                }
              } finally {
                setBusy(false);
              }
            }}
            accessibilityRole="button"
            accessibilityLabel="Auto orient upright"
            style={[styles.toolBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.toolText, { color: colors.textPrimary }]}>Upright</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setBusy(true);
              autoDetectNormalizedQuad(sourceUri)
                .then(setQuad)
                .finally(() => setBusy(false));
            }}
            accessibilityRole="button"
            accessibilityLabel="Auto detect document edges"
            style={[styles.toolBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.toolText, { color: colors.primary }]}>Auto</Text>
          </Pressable>
          <Pressable
            onPress={() => setQuad(getDefaultCropQuad(1, 1, 0))}
            accessibilityRole="button"
            accessibilityLabel="Reset crop to full image"
            style={[styles.toolBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.toolText, { color: colors.textPrimary }]}>Full</Text>
          </Pressable>
          {onSaveMultiple ? (
            <Pressable
              onPress={async () => {
                if (busy) return;
                setBusy(true);
                try {
                  const [left, right] = await splitSpreadPage(
                    sourceUri,
                    quad,
                    filter,
                    adjustments
                  );
                  onSaveMultiple([
                    {
                      originalUri: sourceUri,
                      processedUri: left.uri,
                      cropQuad: quad,
                      filter,
                      adjustments,
                    },
                    {
                      originalUri: sourceUri,
                      processedUri: right.uri,
                      cropQuad: quad,
                      filter,
                      adjustments,
                    },
                  ]);
                } catch (err) {
                  const detail =
                    err instanceof Error && err.message ? `\n\n${err.message}` : '';
                  Alert.alert(
                    'Split Failed',
                    `Could not split spread into two pages.${detail}`
                  );
                } finally {
                  setBusy(false);
                }
              }}
              accessibilityRole="button"
              accessibilityLabel="Split two-page book spread into two separate pages"
              style={[styles.toolBtn, { borderColor: colors.accent }]}
            >
              <Text style={[styles.toolText, { color: colors.accent }]}>Split 2P</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={[styles.enhancePanel, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    setFilter(opt.id);
                    runProcessing(opt.id, adjustments);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Apply ${opt.label} filter`}
                  style={[
                    styles.filterChip,
                    {
                      borderColor: active ? colors.primary : colors.border,
                      backgroundColor: active ? colors.primary : colors.surfaceElevated,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      { color: active ? colors.primaryText : colors.textPrimary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.adjustGrid}>
            {(
              [
                ['brightness', 'Bright', -100, 100, 15],
                ['contrast', 'Contrast', -100, 100, 15],
                ['sharpness', 'Sharp', 0, 100, 20],
                ['whitening', 'Whiten', 0, 100, 15],
              ] as ['brightness' | 'contrast' | 'sharpness' | 'whitening', string, number, number, number][]
            ).map(([key, label, min, max, delta]) => {
              const currentVal = adjustments[key] ?? 0;
              return (
              <View key={key} style={[styles.adjustItem, { borderColor: colors.border }]}>
                <Text style={[styles.adjustLabel, { color: colors.textSecondary }]}>
                  {label}: {currentVal}
                </Text>
                <View style={styles.stepperRow}>
                  <Pressable
                    onPress={() => {
                      const next = {
                        ...adjustments,
                        [key]: Math.max(min, currentVal - delta),
                      };
                      setAdjustments(next);
                      runProcessing(filter, next);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Decrease ${label}`}
                    style={[styles.stepBtn, { borderColor: colors.border }]}
                  >
                    <Text style={[styles.stepText, { color: colors.textPrimary }]}>-</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      const next = {
                        ...adjustments,
                        [key]: Math.min(max, currentVal + delta),
                      };
                      setAdjustments(next);
                      runProcessing(filter, next);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Increase ${label}`}
                    style={[styles.stepBtn, { borderColor: colors.border }]}
                  >
                    <Text style={[styles.stepText, { color: colors.textPrimary }]}>+</Text>
                  </Pressable>
                </View>
              </View>
              );
            })}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.enhanceFooterRow}
          >
            <Pressable
              onPress={() => {
                const next = {
                  ...adjustments,
                  despeckle: !adjustments.despeckle,
                };
                setAdjustments(next);
                runProcessing(filter, next);
              }}
              accessibilityRole="switch"
              accessibilityState={{ checked: Boolean(adjustments.despeckle) }}
              accessibilityLabel="Toggle despeckle and bleed-through suppression"
              style={[
                styles.reCropBtn,
                styles.footerHalfBtn,
                {
                  borderColor: adjustments.despeckle ? colors.accent : colors.border,
                  backgroundColor: adjustments.despeckle ? colors.accentSoft : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.reCropText,
                  { color: adjustments.despeckle ? colors.accent : colors.textPrimary },
                ]}
              >
                {adjustments.despeckle ? 'Bleed: On' : 'Clean Bleed'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const next = {
                  ...adjustments,
                  cleanMargins: !adjustments.cleanMargins,
                };
                setAdjustments(next);
                runProcessing(filter, next);
              }}
              accessibilityRole="switch"
              accessibilityState={{ checked: Boolean(adjustments.cleanMargins) }}
              accessibilityLabel="Toggle clean outer margins"
              style={[
                styles.reCropBtn,
                styles.footerHalfBtn,
                {
                  borderColor: adjustments.cleanMargins ? colors.accent : colors.border,
                  backgroundColor: adjustments.cleanMargins ? colors.accentSoft : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.reCropText,
                  { color: adjustments.cleanMargins ? colors.accent : colors.textPrimary },
                ]}
              >
                {adjustments.cleanMargins ? 'Edges: On' : 'Clean Edges'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const next = {
                  ...adjustments,
                  decurl: !adjustments.decurl,
                };
                setAdjustments(next);
                runProcessing(filter, next);
              }}
              accessibilityRole="switch"
              accessibilityState={{ checked: Boolean(adjustments.decurl) }}
              accessibilityLabel="Toggle page curl flattening"
              style={[
                styles.reCropBtn,
                styles.footerHalfBtn,
                {
                  borderColor: adjustments.decurl ? colors.accent : colors.border,
                  backgroundColor: adjustments.decurl ? colors.accentSoft : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.reCropText,
                  { color: adjustments.decurl ? colors.accent : colors.textPrimary },
                ]}
              >
                {adjustments.decurl ? 'Decurl: On' : 'Decurl'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const curr = adjustments.stamp ?? 'none';
                const idx = STAMP_CYCLE.indexOf(curr);
                const nextStamp = STAMP_CYCLE[(idx + 1) % STAMP_CYCLE.length];
                const next = { ...adjustments, stamp: nextStamp };
                setAdjustments(next);
                runProcessing(filter, next);
              }}
              accessibilityRole="button"
              accessibilityLabel="Cycle status stamp overlay"
              style={[
                styles.reCropBtn,
                styles.footerHalfBtn,
                {
                  borderColor:
                    adjustments.stamp && adjustments.stamp !== 'none'
                      ? colors.accent
                      : colors.border,
                  backgroundColor:
                    adjustments.stamp && adjustments.stamp !== 'none'
                      ? colors.accentSoft
                      : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.reCropText,
                  {
                    color:
                      adjustments.stamp && adjustments.stamp !== 'none'
                        ? colors.accent
                        : colors.textPrimary,
                  },
                ]}
                numberOfLines={1}
              >
                {adjustments.stamp && adjustments.stamp !== 'none'
                  ? adjustments.stamp
                  : 'Stamp'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setSignatureOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Draw handwritten signature"
              style={[
                styles.reCropBtn,
                styles.footerHalfBtn,
                {
                  borderColor:
                    adjustments.signatureStrokes && adjustments.signatureStrokes.length > 0
                      ? colors.accent
                      : colors.border,
                  backgroundColor:
                    adjustments.signatureStrokes && adjustments.signatureStrokes.length > 0
                      ? colors.accentSoft
                      : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.reCropText,
                  {
                    color:
                      adjustments.signatureStrokes && adjustments.signatureStrokes.length > 0
                        ? colors.accent
                        : colors.textPrimary,
                  },
                ]}
              >
                Sign
              </Text>
            </Pressable>
            <Pressable
              onPress={() =>
                setBrushTool((prev) => (prev === 'eraser' ? 'none' : 'eraser'))
              }
              accessibilityRole="switch"
              accessibilityState={{ checked: brushTool === 'eraser' }}
              accessibilityLabel="Toggle interactive paper eraser brush"
              style={[
                styles.reCropBtn,
                styles.footerHalfBtn,
                {
                  borderColor: brushTool === 'eraser' ? colors.accent : colors.border,
                  backgroundColor:
                    brushTool === 'eraser' ? colors.accentSoft : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.reCropText,
                  { color: brushTool === 'eraser' ? colors.accent : colors.textPrimary },
                ]}
              >
                {brushTool === 'eraser' ? 'Brush: On' : 'Brush'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() =>
                setBrushTool((prev) => (prev === 'highlight' ? 'none' : 'highlight'))
              }
              accessibilityRole="switch"
              accessibilityState={{ checked: brushTool === 'highlight' }}
              accessibilityLabel="Toggle translucent yellow highlighter"
              style={[
                styles.reCropBtn,
                styles.footerHalfBtn,
                {
                  borderColor: brushTool === 'highlight' ? colors.accent : colors.border,
                  backgroundColor:
                    brushTool === 'highlight' ? colors.accentSoft : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.reCropText,
                  { color: brushTool === 'highlight' ? colors.accent : colors.textPrimary },
                ]}
              >
                {brushTool === 'highlight' ? 'Highlight: On' : 'Highlight'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() =>
                setBrushTool((prev) => (prev === 'redact' ? 'none' : 'redact'))
              }
              accessibilityRole="switch"
              accessibilityState={{ checked: brushTool === 'redact' }}
              accessibilityLabel="Toggle blackout redaction brush"
              style={[
                styles.reCropBtn,
                styles.footerHalfBtn,
                {
                  borderColor: brushTool === 'redact' ? colors.danger : colors.border,
                  backgroundColor:
                    brushTool === 'redact' ? colors.accentSoft : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.reCropText,
                  { color: brushTool === 'redact' ? colors.danger : colors.textPrimary },
                ]}
              >
                {brushTool === 'redact' ? 'Redact: On' : 'Redact'}
              </Text>
            </Pressable>
            {(adjustments.eraserStrokes && adjustments.eraserStrokes.length > 0) ||
            (adjustments.highlightStrokes && adjustments.highlightStrokes.length > 0) ||
            (adjustments.redactionStrokes && adjustments.redactionStrokes.length > 0) ? (
              <Pressable
                onPress={() => {
                  let next = { ...adjustments };
                  if (brushTool === 'redact' && (adjustments.redactionStrokes?.length ?? 0) > 0) {
                    next.redactionStrokes = (adjustments.redactionStrokes ?? []).slice(0, -1);
                  } else if (
                    brushTool === 'highlight' &&
                    (adjustments.highlightStrokes?.length ?? 0) > 0
                  ) {
                    next.highlightStrokes = (adjustments.highlightStrokes ?? []).slice(0, -1);
                  } else if ((adjustments.eraserStrokes?.length ?? 0) > 0) {
                    next.eraserStrokes = (adjustments.eraserStrokes ?? []).slice(0, -1);
                  } else if ((adjustments.highlightStrokes?.length ?? 0) > 0) {
                    next.highlightStrokes = (adjustments.highlightStrokes ?? []).slice(0, -1);
                  } else {
                    next.redactionStrokes = (adjustments.redactionStrokes ?? []).slice(0, -1);
                  }
                  setAdjustments(next);
                  runProcessing(filter, next);
                }}
                accessibilityRole="button"
                accessibilityLabel="Undo last brush stroke"
                style={[styles.reCropBtn, styles.footerHalfBtn, { borderColor: colors.border }]}
              >
                <Text style={[styles.reCropText, { color: colors.textSecondary }]}>
                  Undo
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => {
                setBrushTool('none');
                setStep('crop');
              }}
              accessibilityRole="button"
              accessibilityLabel="Return to crop corner editor"
              style={[styles.reCropBtn, styles.footerHalfBtn, { borderColor: colors.border }]}
            >
              <Text style={[styles.reCropText, { color: colors.primary }]}>
                Corners
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setBrushTool('none');
                setAdjustments(DEFAULT_ADJUSTMENTS);
                runProcessing(filter, DEFAULT_ADJUSTMENTS);
              }}
              accessibilityRole="button"
              accessibilityLabel="Reset adjustments to default"
              style={[styles.reCropBtn, styles.footerHalfBtn, { borderColor: colors.border }]}
            >
              <Text style={[styles.reCropText, { color: colors.textSecondary }]}>
                Reset
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      )}

      <SignatureModal
        visible={signatureOpen}
        initialStrokes={adjustments.signatureStrokes ?? []}
        onClose={() => setSignatureOpen(false)}
        onApply={(strokes) => {
          setSignatureOpen(false);
          const next = { ...adjustments, signatureStrokes: strokes };
          setAdjustments(next);
          runProcessing(filter, next);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  headerBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  headerBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  headerPrimaryBtn: {
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  headerPrimaryText: {
    fontSize: 13,
    fontWeight: '700',
  },
  previewArea: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#0F172A',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  overlayLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  handle: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  toolbar: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    borderTopWidth: 1,
  },
  toolBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  toolText: {
    fontSize: 13,
    fontWeight: '600',
  },
  enhancePanel: {
    borderTopWidth: 1,
    padding: 12,
    gap: 10,
  },
  filterRow: {
    gap: 8,
  },
  filterChip: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  adjustGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  adjustItem: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    gap: 6,
    alignItems: 'center',
  },
  adjustLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  stepperRow: {
    flexDirection: 'row',
    gap: 8,
  },
  stepBtn: {
    width: 30,
    height: 28,
    borderWidth: 1,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    fontSize: 15,
    fontWeight: '700',
  },
  reCropBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: 'center',
  },
  reCropText: {
    fontSize: 13,
    fontWeight: '600',
  },
  enhanceFooterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  footerHalfBtn: {
    paddingHorizontal: 14,
  },
  loupeWrap: {
    position: 'absolute',
    top: 14,
    width: LOUPE_SIZE,
    height: LOUPE_SIZE,
    borderRadius: LOUPE_SIZE / 2,
    borderWidth: 2.5,
    overflow: 'hidden',
    backgroundColor: '#0B1020',
    shadowColor: '#000000',
    shadowOpacity: 0.45,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  loupeCrossH: {
    position: 'absolute',
    left: LOUPE_SIZE * 0.5 - 10,
    top: LOUPE_SIZE * 0.5 - 0.75,
    width: 20,
    height: 1.5,
    backgroundColor: '#60A5FA',
  },
  loupeCrossV: {
    position: 'absolute',
    left: LOUPE_SIZE * 0.5 - 0.75,
    top: LOUPE_SIZE * 0.5 - 10,
    width: 1.5,
    height: 20,
    backgroundColor: '#60A5FA',
  },
  comparePill: {
    position: 'absolute',
    top: 12,
    right: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  comparePillText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
});
