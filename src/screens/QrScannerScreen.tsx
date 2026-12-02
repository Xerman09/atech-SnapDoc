import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BarcodeScanningResult,
  CameraView,
  useCameraPermissions,
} from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  addBarcodeHistoryItem,
  clearBarcodeHistory,
  deleteBarcodeHistoryItem,
  listBarcodeHistory,
} from '../services/storage/database';
import { useTheme } from '../theme/ThemeContext';
import { BarcodeHistoryItem } from '../types/scanner';
import {
  parseBarcodePayload,
  ParsedBarcodePayload,
} from '../utils/barcodeParser';
import { formatRelativeDate } from '../utils/dateFormat';

interface QrScannerScreenProps {
  onBack: () => void;
}

const PAYLOAD_ICON: Record<
  BarcodeHistoryItem['payloadType'],
  keyof typeof Ionicons.glyphMap
> = {
  url: 'link-outline',
  wifi: 'wifi-outline',
  vcard: 'person-outline',
  email: 'mail-outline',
  phone: 'call-outline',
  product_barcode: 'barcode-outline',
  plain_text: 'document-text-outline',
};

export function QrScannerScreen({ onBack }: QrScannerScreenProps) {
  const { colors } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const [tab, setTab] = useState<'scan' | 'history'>('scan');
  const [scanned, setScanned] = useState<{
    format: string;
    parsed: ParsedBarcodePayload;
  } | null>(null);
  const [history, setHistory] = useState<BarcodeHistoryItem[]>([]);
  const [manualInput, setManualInput] = useState('');

  const loadHistory = useCallback(async () => {
    const items = await listBarcodeHistory();
    setHistory(items);
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleDecodedValue = async (raw: string, format: string) => {
    const parsed = parseBarcodePayload(raw, format);
    if (!parsed.rawValue) return;
    setScanned({ format, parsed });
    await addBarcodeHistoryItem({
      format,
      rawValue: parsed.rawValue,
      payloadType: parsed.payloadType,
    });
    await loadHistory();
  };

  const handleBarcodeScanned = (result: BarcodeScanningResult) => {
    if (scanned) return;
    void handleDecodedValue(result.data, result.type || 'qr');
  };

  const confirmOpenUrl = (safeUrl: string) => {
    Alert.alert(
      'Open External Link?',
      `Do you want to open this link in your browser?\n\n${safeUrl}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open Link',
          onPress: () => {
            void Linking.openURL(safeUrl);
          },
        },
      ]
    );
  };

  const shareText = async (text: string) => {
    try {
      await Share.share({ message: text });
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back to Tools"
          style={[styles.headerBtn, { borderColor: colors.border }]}
        >
          <Ionicons name="chevron-back" size={16} color={colors.textPrimary} />
          <Text style={[styles.headerBtnText, { color: colors.textPrimary }]}>
            Back
          </Text>
        </Pressable>

        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
          QR & Barcode
        </Text>

        <Pressable
          onPress={() => setTab((prev) => (prev === 'scan' ? 'history' : 'scan'))}
          accessibilityRole="button"
          accessibilityLabel={
            tab === 'scan' ? 'View scan history' : 'Return to live scanner'
          }
          style={[
            styles.headerBtn,
            {
              borderColor: tab === 'history' ? colors.accent : colors.border,
              backgroundColor: tab === 'history' ? colors.accentSoft : 'transparent',
            },
          ]}
        >
          <Ionicons
            name={tab === 'scan' ? 'time-outline' : 'qr-code-outline'}
            size={15}
            color={tab === 'history' ? colors.accent : colors.textPrimary}
          />
          <Text
            style={[
              styles.headerBtnText,
              { color: tab === 'history' ? colors.accent : colors.textPrimary },
            ]}
          >
            {tab === 'scan' ? `History (${history.length})` : 'Scanner'}
          </Text>
        </Pressable>
      </View>

      {tab === 'history' ? (
        <View style={styles.historyWrap}>
          {history.length > 0 ? (
            <View style={styles.historyHeader}>
              <Text style={[styles.historyCount, { color: colors.textSecondary }]}>
                {history.length} saved {history.length === 1 ? 'code' : 'codes'}
              </Text>
              <Pressable
                onPress={() => {
                  Alert.alert(
                    'Clear Scan History?',
                    'Remove all saved QR and barcode scan entries?',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Clear All',
                        style: 'destructive',
                        onPress: async () => {
                          await clearBarcodeHistory();
                          await loadHistory();
                        },
                      },
                    ]
                  );
                }}
                accessibilityRole="button"
                accessibilityLabel="Clear all barcode scan history"
              >
                <Text style={[styles.clearText, { color: colors.danger }]}>
                  Clear All
                </Text>
              </Pressable>
            </View>
          ) : null}

          <FlatList
            data={history}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.historyList}
            ListEmptyComponent={
              <View
                style={[
                  styles.emptyBox,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Ionicons name="qr-code-outline" size={28} color={colors.textMuted} />
                <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                  No QR or barcode scans yet
                </Text>
                <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                  Point the camera at any QR code, Wi-Fi code, or retail barcode to decode it offline.
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const parsed = parseBarcodePayload(item.rawValue, item.format);
              return (
                <View
                  style={[
                    styles.historyCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={[styles.iconBadge, { backgroundColor: colors.accentSoft }]}>
                    <Ionicons
                      name={PAYLOAD_ICON[item.payloadType]}
                      size={18}
                      color={colors.accent}
                    />
                  </View>
                  <View style={styles.historyMeta}>
                    <Text
                      style={[styles.historyLabel, { color: colors.textPrimary }]}
                      numberOfLines={2}
                    >
                      {parsed.displayLabel}
                    </Text>
                    <Text style={[styles.historySub, { color: colors.textMuted }]}>
                      {item.format.toUpperCase()} • {formatRelativeDate(item.scannedAt)}
                    </Text>
                  </View>
                  <View style={styles.historyActions}>
                    {parsed.safeUrl ? (
                      <Pressable
                        onPress={() => confirmOpenUrl(parsed.safeUrl!)}
                        accessibilityRole="button"
                        accessibilityLabel={`Open link ${parsed.displayLabel}`}
                        style={[styles.miniBtn, { backgroundColor: colors.accentSoft }]}
                      >
                        <Ionicons name="open-outline" size={15} color={colors.accent} />
                      </Pressable>
                    ) : null}
                    <Pressable
                      onPress={() => void shareText(item.rawValue)}
                      accessibilityRole="button"
                      accessibilityLabel={`Share ${parsed.displayLabel}`}
                      style={[styles.miniBtn, { backgroundColor: colors.surfaceElevated }]}
                    >
                      <Ionicons name="share-outline" size={15} color={colors.textPrimary} />
                    </Pressable>
                    <Pressable
                      onPress={async () => {
                        await deleteBarcodeHistoryItem(item.id);
                        await loadHistory();
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Delete scan history item"
                      style={[styles.miniBtn, { backgroundColor: colors.surfaceElevated }]}
                    >
                      <Ionicons name="trash-outline" size={15} color={colors.danger} />
                    </Pressable>
                  </View>
                </View>
              );
            }}
          />
        </View>
      ) : (
        <View style={styles.scannerWrap}>
          {Platform.OS === 'web' ? (
            <View
              style={[
                styles.webFallbackCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="qr-code-outline" size={32} color={colors.accent} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                Live QR Camera Requires Mobile Device
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                Paste any QR or barcode string below to test offline parsing and scan history on Web.
              </Text>
              <TextInput
                value={manualInput}
                onChangeText={setManualInput}
                placeholder="https://example.com or WIFI:T:WPA;S:Net;P:1234;;"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Paste QR or barcode payload"
                style={[
                  styles.manualInput,
                  {
                    color: colors.textPrimary,
                    borderColor: colors.border,
                    backgroundColor: colors.background,
                  },
                ]}
              />
              <Pressable
                onPress={() => {
                  if (!manualInput.trim()) return;
                  void handleDecodedValue(manualInput.trim(), 'qr');
                  setManualInput('');
                }}
                accessibilityRole="button"
                accessibilityLabel="Decode pasted QR payload"
                style={[styles.primaryBtn, { backgroundColor: colors.heroBg }]}
              >
                <Text style={[styles.primaryBtnText, { color: colors.heroText }]}>
                  Decode Offline
                </Text>
              </Pressable>
            </View>
          ) : !permission?.granted ? (
            <View
              style={[
                styles.webFallbackCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="camera-outline" size={32} color={colors.accent} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                Camera Permission Required
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                ATECH DocScan decodes QR codes and barcodes 100% locally on your device.
              </Text>
              <Pressable
                onPress={() => void requestPermission()}
                accessibilityRole="button"
                accessibilityLabel="Grant camera permission for QR scanner"
                style={[styles.primaryBtn, { backgroundColor: colors.heroBg }]}
              >
                <Text style={[styles.primaryBtnText, { color: colors.heroText }]}>
                  Allow Camera
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.cameraContainer}>
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                enableTorch={torchOn}
                onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
                barcodeScannerSettings={{
                  barcodeTypes: [
                    'qr',
                    'ean13',
                    'ean8',
                    'upc_a',
                    'upc_e',
                    'code128',
                    'code39',
                    'pdf417',
                    'aztec',
                    'datamatrix',
                  ],
                }}
              />
              <View style={styles.reticleOverlay} pointerEvents="none">
                <View style={styles.reticleBox} />
                <Text style={styles.reticleHint}>
                  Align QR code or barcode inside the frame
                </Text>
              </View>
              <Pressable
                onPress={() => setTorchOn((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={torchOn ? 'Turn flashlight off' : 'Turn flashlight on'}
                style={styles.torchBtn}
              >
                <Ionicons
                  name={torchOn ? 'flash' : 'flash-outline'}
                  size={20}
                  color="#FFFFFF"
                />
                <Text style={styles.torchText}>{torchOn ? 'Flash On' : 'Flash'}</Text>
              </Pressable>
            </View>
          )}

          {scanned ? (
            <View
              style={[
                styles.resultCard,
                { backgroundColor: colors.surface, borderColor: colors.accent },
              ]}
            >
              <View style={styles.resultTop}>
                <View style={[styles.iconBadge, { backgroundColor: colors.accentSoft }]}>
                  <Ionicons
                    name={PAYLOAD_ICON[scanned.parsed.payloadType]}
                    size={20}
                    color={colors.accent}
                  />
                </View>
                <View style={styles.historyMeta}>
                  <Text style={[styles.resultType, { color: colors.accent }]}>
                    {scanned.format.toUpperCase()} • {scanned.parsed.payloadType.replace('_', ' ')}
                  </Text>
                  <Text style={[styles.resultLabel, { color: colors.textPrimary }]}>
                    {scanned.parsed.displayLabel}
                  </Text>
                  {scanned.parsed.wifi ? (
                    <Text style={[styles.resultExtra, { color: colors.textSecondary }]}>
                      Password: {scanned.parsed.wifi.password ?? 'None'} ({scanned.parsed.wifi.encryption ?? 'Open'})
                    </Text>
                  ) : null}
                </View>
              </View>
              <View style={styles.resultActions}>
                {scanned.parsed.safeUrl ? (
                  <Pressable
                    onPress={() => confirmOpenUrl(scanned.parsed.safeUrl!)}
                    accessibilityRole="button"
                    accessibilityLabel="Open scanned URL"
                    style={[styles.actionBtn, { backgroundColor: colors.heroBg }]}
                  >
                    <Text style={[styles.actionBtnText, { color: colors.heroText }]}>
                      Open Link
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => void shareText(scanned.parsed.rawValue)}
                  accessibilityRole="button"
                  accessibilityLabel="Share decoded code text"
                  style={[styles.actionBtn, { backgroundColor: colors.accentSoft }]}
                >
                  <Text style={[styles.actionBtnText, { color: colors.accent }]}>
                    Share / Copy
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setScanned(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Scan another QR or barcode"
                  style={[
                    styles.actionBtn,
                    { borderWidth: 1, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.actionBtnText, { color: colors.textPrimary }]}>
                    Scan Again
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      )}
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
    gap: 8,
  },
  headerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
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
  scannerWrap: {
    flex: 1,
    padding: 16,
    gap: 14,
  },
  cameraContainer: {
    flex: 1,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#000',
    position: 'relative',
  },
  reticleOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  reticleBox: {
    width: 230,
    height: 230,
    borderRadius: 20,
    borderWidth: 2.5,
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(56, 189, 248, 0.06)',
  },
  reticleHint: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  torchBtn: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  torchText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  resultCard: {
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  resultTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  resultType: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  resultLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    marginTop: 2,
  },
  resultExtra: {
    fontSize: 12.5,
    marginTop: 4,
  },
  resultActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionBtn: {
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  webFallbackCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  manualInput: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
  },
  primaryBtn: {
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: 4,
  },
  primaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  historyWrap: {
    flex: 1,
    padding: 16,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  historyCount: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  clearText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  historyList: {
    gap: 10,
    paddingBottom: 24,
  },
  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyMeta: {
    flex: 1,
  },
  historyLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  historySub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  historyActions: {
    flexDirection: 'row',
    gap: 6,
  },
  miniBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});
