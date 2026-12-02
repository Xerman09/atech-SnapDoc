import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';

export type BottomTabId = 'home' | 'files' | 'tools' | 'settings';

interface BottomNavBarProps {
  activeTab: BottomTabId;
  onSelectTab: (tab: BottomTabId) => void;
  onPressScan: () => void;
}

interface TabItemConfig {
  id: BottomTabId;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}

const LEFT_TABS: TabItemConfig[] = [
  { id: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { id: 'files', label: 'Files', icon: 'folder-outline', activeIcon: 'folder' },
];

const RIGHT_TABS: TabItemConfig[] = [
  { id: 'tools', label: 'Tools', icon: 'grid-outline', activeIcon: 'grid' },
  { id: 'settings', label: 'Settings', icon: 'settings-outline', activeIcon: 'settings' },
];

export function BottomNavBar({
  activeTab,
  onSelectTab,
  onPressScan,
}: BottomNavBarProps) {
  const { colors } = useTheme();

  const renderTab = (tab: TabItemConfig) => {
    const selected = activeTab === tab.id;
    return (
      <Pressable
        key={tab.id}
        onPress={() => onSelectTab(tab.id)}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        accessibilityLabel={`${tab.label} tab`}
        style={({ pressed }) => [styles.tabBtn, { opacity: pressed ? 0.72 : 1 }]}
      >
        <Ionicons
          name={selected ? tab.activeIcon : tab.icon}
          size={21}
          color={selected ? colors.accent : colors.textMuted}
        />
        <Text
          style={[
            styles.tabLabel,
            {
              color: selected ? colors.accent : colors.textMuted,
              fontWeight: selected ? '700' : '500',
            },
          ]}
          numberOfLines={1}
        >
          {tab.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
      ]}
      accessibilityRole="tablist"
    >
      {LEFT_TABS.map(renderTab)}

      <View style={styles.centerSlot}>
        <Pressable
          onPress={onPressScan}
          accessibilityRole="button"
          accessibilityLabel="Scan document with camera"
          style={({ pressed }) => [
            styles.scanFab,
            {
              backgroundColor: colors.heroBg,
              borderColor: colors.surface,
              opacity: pressed ? 0.92 : 1,
              transform: [{ scale: pressed ? 0.95 : 1 }],
            },
          ]}
        >
          <Ionicons name="camera" size={25} color={colors.heroText} />
        </Pressable>
        <Text style={[styles.scanLabel, { color: colors.textSecondary }]}>Scan</Text>
      </View>

      {RIGHT_TABS.map(renderTab)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 10,
    minHeight: 64,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 11,
    letterSpacing: 0.1,
  },
  centerSlot: {
    width: 72,
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: -24,
  },
  scanFab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
  },
  scanLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 3,
  },
});
