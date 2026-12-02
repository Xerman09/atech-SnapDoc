import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { StudioShell } from './StudioShell';

interface AppLoadingScreenProps {
  message?: string;
  error?: string | null;
  onRetry?: () => void;
}

export function AppLoadingScreen({
  message = 'Preparing your offline workspace...',
  error = null,
  onRetry,
}: AppLoadingScreenProps) {
  const { colors } = useTheme();

  return (
    <StudioShell style={styles.container}>
      <View
        style={styles.card}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={error ? `Startup error: ${error}` : `ATECH DocScan loading. ${message}`}
      >
        <View
          style={[
            styles.logoContainer,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logo}
            accessibilityLabel="ATECH DocScan logo"
          />
        </View>

        <Text style={[styles.brandTitle, { color: colors.textPrimary }]}>
          DocScan
        </Text>
        <Text style={[styles.tagline, { color: colors.textSecondary }]}>
          by ATECH
        </Text>

        {error ? (
          <View
            style={[
              styles.errorBox,
              {
                backgroundColor: colors.surface,
                borderColor: colors.danger,
              },
            ]}
          >
            <Ionicons name="alert-circle-outline" size={20} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.textPrimary }]}>
              {error}
            </Text>
            {onRetry && (
              <Pressable
                onPress={onRetry}
                accessibilityRole="button"
                accessibilityLabel="Retry loading workspace"
                style={({ pressed }) => [
                  styles.retryBtn,
                  {
                    backgroundColor: colors.heroBg,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Ionicons name="refresh" size={16} color={colors.heroText} />
                <Text style={[styles.retryText, { color: colors.heroText }]}>
                  Retry
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={styles.loaderGroup}>
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={[styles.statusText, { color: colors.textSecondary }]}>
              {message}
            </Text>
          </View>
        )}
      </View>
    </StudioShell>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  card: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 320,
  },
  logoContainer: {
    width: 84,
    height: 84,
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  tagline: {
    fontSize: 13.5,
    fontWeight: '500',
    marginTop: 4,
    marginBottom: 28,
  },
  loaderGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  errorBox: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 4,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
