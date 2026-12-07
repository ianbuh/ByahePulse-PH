import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { FONTS, getTheme } from '../theme';

const DISMISS_KEY = 'bp_install_banner_dismissed_v1';

interface Props {
  darkMode: boolean;
}

export const InstallPwaBanner: React.FC<Props> = ({ darkMode }) => {
  const t = getTheme(darkMode);
  const [visible, setVisible] = useState(false);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {
      if (window.localStorage.getItem(DISMISS_KEY) === '1') return;
      const isStandalone =
        window.matchMedia?.('(display-mode: standalone)').matches ||
        Boolean((window.navigator as any).standalone);
      if (isStandalone) return;

      const ua = window.navigator.userAgent || '';
      const isIos = /iPhone|iPad|iPod/i.test(ua);
      if (isIos) {
        setIsIosSafari(true);
        setVisible(true);
      }

      const onBeforeInstall = (e: Event) => {
        e.preventDefault();
        setDeferredPrompt(e);
        setIsIosSafari(false);
        setVisible(true);
      };
      window.addEventListener('beforeinstallprompt', onBeforeInstall);
      return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    } catch {
      return;
    }
  }, []);

  if (Platform.OS !== 'web' || !visible) return null;

  const handleDismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    try {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      setVisible(false);
    } catch {
      // Ignore
    }
  };

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: t.surface,
          borderColor: t.border,
        },
      ]}
    >
      <View style={[styles.iconCircle, { backgroundColor: t.accentSoft }]}>
        <Ionicons name="phone-portrait-outline" size={16} color={t.accentText} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: t.text }]} numberOfLines={1}>
          Install ByahePulse
        </Text>
        <Text style={[styles.sub, { color: t.textMuted }]} numberOfLines={2}>
          {isIosSafari
            ? 'Tap Share → Add to Home Screen for full-screen offline access.'
            : 'Add to your home screen for instant offline commute access.'}
        </Text>
      </View>
      {deferredPrompt ? (
        <TouchableOpacity
          onPress={handleInstallClick}
          style={[styles.installBtn, { backgroundColor: t.accent }]}
        >
          <Text style={[styles.installBtnText, { color: t.accentContrast }]}>Install</Text>
        </TouchableOpacity>
      ) : null}
      <TouchableOpacity
        onPress={handleDismiss}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={{ padding: 4 }}
      >
        <Ionicons name="close" size={16} color={t.textMuted} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 18,
    marginTop: 8,
    marginBottom: 4,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 18,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FONTS.sansBold,
    fontSize: 13,
  },
  sub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 1,
  },
  installBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  installBtnText: {
    fontFamily: FONTS.sansBold,
    fontSize: 11,
  },
});
