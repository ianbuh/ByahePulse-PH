import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  APP_BUILD_TAG,
  APP_VERSION,
  APP_WHATS_NEW,
  FARE_MATRIX_VERSION,
  IS_PRODUCTION_LIVE_ONLY,
} from '../config/runtimeConfig';
import { FONTS, getTheme } from '../theme';
import { formatTimeAgo } from '../utils/format';

interface Props {
  visible: boolean;
  darkMode: boolean;
  isStudent: boolean;
  isOffline: boolean;
  lastSyncedIso: string;
  onToggleDarkMode: () => void;
  onToggleStudent: () => void;
  onToggleOffline: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<Props> = ({
  visible,
  darkMode,
  isStudent,
  isOffline,
  lastSyncedIso,
  onToggleDarkMode,
  onToggleStudent,
  onToggleOffline,
  onClose,
}) => {
  const t = getTheme(darkMode);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: t.surface, borderColor: t.border },
          ]}
        >
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: t.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="settings-outline" size={18} color={t.accentText} />
              <Text style={[styles.title, { color: t.text }]}>
                Settings & App Version
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={t.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Version & Build Verification Card */}
          <View
            style={[
              styles.card,
              { backgroundColor: t.surfaceElevated, borderColor: t.border },
            ]}
          >
            <View style={styles.versionTopRow}>
              <Text style={[styles.versionHeading, { color: t.text }]}>
                ByahePulse PH v{APP_VERSION}
              </Text>
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: IS_PRODUCTION_LIVE_ONLY
                      ? t.successBg
                      : t.accentSoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    {
                      color: IS_PRODUCTION_LIVE_ONLY
                        ? t.successText
                        : t.accentText,
                    },
                  ]}
                >
                  {IS_PRODUCTION_LIVE_ONLY ? 'LIVE PROD' : 'PREVIEW'}
                </Text>
              </View>
            </View>

            <View style={styles.metaGrid}>
              <View style={styles.metaRow}>
                <Text style={[styles.metaLabel, { color: t.textMuted }]}>
                  Build ID
                </Text>
                <Text style={[styles.metaValue, { color: t.text }]}>
                  {APP_BUILD_TAG}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={[styles.metaLabel, { color: t.textMuted }]}>
                  Platform
                </Text>
                <Text style={[styles.metaValue, { color: t.text }]}>
                  {Platform.OS.toUpperCase()} · Expo OTA Ready
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={[styles.metaLabel, { color: t.textMuted }]}>
                  Fare Matrix
                </Text>
                <Text style={[styles.metaValue, { color: t.text }]}>
                  {FARE_MATRIX_VERSION}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={[styles.metaLabel, { color: t.textMuted }]}>
                  Last Synced
                </Text>
                <Text style={[styles.metaValue, { color: t.text }]}>
                  {formatTimeAgo(lastSyncedIso)}
                </Text>
              </View>
            </View>

            <View style={[styles.notesBox, { borderTopColor: t.border }]}>
              <Text style={[styles.notesLabel, { color: t.textMuted }]}>
                LATEST UPDATE INCLUDED
              </Text>
              <Text style={[styles.notesBody, { color: t.textSecondary }]}>
                {APP_WHATS_NEW}
              </Text>
            </View>
          </View>

          {/* Preferences */}
          <View
            style={[
              styles.card,
              { backgroundColor: t.surfaceElevated, borderColor: t.border },
            ]}
          >
            <TouchableOpacity onPress={onToggleDarkMode} style={styles.prefRow}>
              <View style={styles.prefLeft}>
                <Ionicons
                  name={darkMode ? 'moon-outline' : 'sunny-outline'}
                  size={16}
                  color={t.accentText}
                />
                <Text style={[styles.prefLabel, { color: t.text }]}>
                  Appearance
                </Text>
              </View>
              <Text style={[styles.prefValue, { color: t.accentText }]}>
                {darkMode ? 'Dark Mode' : 'Light Mode'}
              </Text>
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: t.border }]} />

            <TouchableOpacity onPress={onToggleStudent} style={styles.prefRow}>
              <View style={styles.prefLeft}>
                <Ionicons name="school-outline" size={16} color={t.accentText} />
                <Text style={[styles.prefLabel, { color: t.text }]}>
                  Fare Profile
                </Text>
              </View>
              <Text style={[styles.prefValue, { color: t.accentText }]}>
                {isStudent ? 'Student / Senior / PWD (-20%)' : 'Regular'}
              </Text>
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: t.border }]} />

            <TouchableOpacity onPress={onToggleOffline} style={styles.prefRow}>
              <View style={styles.prefLeft}>
                <Ionicons
                  name={isOffline ? 'cloud-offline-outline' : 'wifi-outline'}
                  size={16}
                  color={t.accentText}
                />
                <Text style={[styles.prefLabel, { color: t.text }]}>
                  Network Mode
                </Text>
              </View>
              <Text style={[styles.prefValue, { color: t.accentText }]}>
                {isOffline ? 'Offline Cached' : 'Online Live'}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={onClose}
            style={[styles.doneBtn, { backgroundColor: t.accent }]}
          >
            <Text style={[styles.doneBtnText, { color: t.accentContrast }]}>Done</Text>
          </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 12, 16, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontFamily: FONTS.serifBold, fontSize: 18 },
  closeBtn: { padding: 4 },
  card: {
    borderRadius: 6,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  versionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  versionHeading: {
    fontFamily: FONTS.sansBold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  metaGrid: { gap: 5 },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: { fontSize: 12, fontWeight: '500' },
  metaValue: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  notesBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    gap: 3,
  },
  notesLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  notesBody: { fontSize: 12, lineHeight: 17 },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  prefLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  prefLabel: { fontSize: 13, fontWeight: '600' },
  prefValue: { fontSize: 12, fontWeight: '700' },
  divider: { height: StyleSheet.hairlineWidth },
  doneBtn: {
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: 'center',
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  keyInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
  },
  smallBtn: {
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
});
