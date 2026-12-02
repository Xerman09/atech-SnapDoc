import React, { useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StudioShell } from '../components/StudioShell';
import {
  exportTextToLocalFile,
  normalizeExtractedText,
} from '../services/ocr/ocrService';
import { useTheme } from '../theme/ThemeContext';
import { ScannedPage } from '../types/scanner';

interface ExtractTextScreenProps {
  documentTitle: string;
  page: ScannedPage;
  pageNumber: number;
  onSaveText: (text: string) => Promise<void>;
  onBack: () => void;
}

export function ExtractTextScreen({
  documentTitle,
  page,
  pageNumber,
  onSaveText,
  onBack,
}: ExtractTextScreenProps) {
  const { colors } = useTheme();
  const [text, setText] = useState(page.ocrText ?? '');
  const [saving, setSaving] = useState(false);

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  const handleSave = async () => {
    setSaving(true);
    try {
      const normalized = normalizeExtractedText(text);
      setText(normalized);
      await onSaveText(normalized);
      Alert.alert(
        'Text Indexed Offline',
        'Saved to this page for instant full-text library search and Searchable PDF export.'
      );
    } catch {
      Alert.alert('Save Failed', 'Could not save page text.');
    } finally {
      setSaving(false);
    }
  };

  const handleShareText = async () => {
    const clean = normalizeExtractedText(text);
    if (!clean) {
      Alert.alert('No Text Yet', 'Enter or paste text first to share or copy.');
      return;
    }
    try {
      await Share.share({ message: clean });
    } catch {
      // Dismissed
    }
  };

  const handleExportTxt = async () => {
    const clean = normalizeExtractedText(text);
    if (!clean) {
      Alert.alert('No Text Yet', 'Enter or paste text first to export as .txt.');
      return;
    }
    try {
      await exportTextToLocalFile(`${documentTitle}_page_${pageNumber}`, clean);
    } catch {
      Alert.alert('Export Failed', 'Could not export .txt file.');
    }
  };

  return (
    <StudioShell>
      <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back to document"
          style={[styles.headerBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <Ionicons name="chevron-back" size={16} color={colors.textPrimary} />
          <Text style={[styles.headerBtnText, { color: colors.textPrimary }]}>Back</Text>
        </Pressable>

        <View style={styles.titleWrap}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>
            Page {pageNumber} Text
          </Text>
          <Text style={[styles.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
            Searchable PDF & Library Index
          </Text>
        </View>

        <Pressable
          onPress={() => void handleSave()}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel="Save indexed page text"
          style={[styles.saveBtn, { backgroundColor: colors.heroBg }]}
        >
          <Text style={[styles.saveBtnText, { color: colors.heroText }]}>
            {saving ? '...' : 'Save'}
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View
          style={[
            styles.previewCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Image
            source={{ uri: page.processedUri }}
            style={styles.previewImg}
            resizeMode="contain"
            accessibilityLabel={`Scanned page ${pageNumber} reference preview`}
          />
        </View>

        <View style={styles.metaRow}>
          <Text style={[styles.metaLabel, { color: colors.textSecondary }]}>
            EXTRACTED / INDEXED TEXT
          </Text>
          <Text style={[styles.metaCount, { color: colors.textMuted }]}>
            {wordCount} {wordCount === 1 ? 'word' : 'words'} • {text.length} chars
          </Text>
        </View>

        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          textAlignVertical="top"
          placeholder="Type, dictate, or paste text from this scanned page. Saving indexes it for offline library search and embeds an invisible searchable text layer in exported PDFs."
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Editable page text for offline search and searchable PDF"
          style={[
            styles.editor,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.textPrimary,
            },
          ]}
        />

        <View style={styles.actionRow}>
          <Pressable
            onPress={() => void handleShareText()}
            accessibilityRole="button"
            accessibilityLabel="Share or copy page text"
            style={[
              styles.actionBtn,
              { backgroundColor: colors.accentSoft, borderColor: colors.accent },
            ]}
          >
            <Ionicons name="share-outline" size={16} color={colors.accent} />
            <Text style={[styles.actionBtnText, { color: colors.accent }]}>
              Share / Copy
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void handleExportTxt()}
            accessibilityRole="button"
            accessibilityLabel="Export text as .txt file"
            style={[
              styles.actionBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="document-text-outline" size={16} color={colors.textPrimary} />
            <Text style={[styles.actionBtnText, { color: colors.textPrimary }]}>
              Export .txt
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </StudioShell>
  );
}

const styles = StyleSheet.create({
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
    gap: 3,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  headerBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  titleWrap: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  headerSub: {
    fontSize: 11,
  },
  saveBtn: {
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  body: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  previewCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 8,
    height: 180,
  },
  previewImg: {
    width: '100%',
    height: '100%',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  metaCount: {
    fontSize: 11.5,
  },
  editor: {
    minHeight: 200,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    fontSize: 14,
    lineHeight: 21,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 11,
    paddingVertical: 11,
  },
  actionBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
