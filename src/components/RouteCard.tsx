import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { FONTS, getTheme } from '../theme';
import { CommuterType, RouteBay } from '../types';
import { formatTimeAgo } from '../utils/format';

interface RouteCardProps {
  route: RouteBay;
  hubShortName?: string;
  commuterType: CommuterType;
  isPinned: boolean;
  darkMode?: boolean;
  onTogglePin: (routeId: string) => void;
  onOpenReport: (route: RouteBay) => void;
  onViewMapPath?: (route: RouteBay) => void;
}

/**
 * Editorial Swiss Minimalist Route Row:
 * Pure white surface with ultra-subtle hairline separator, circular soft-tinted mode badge,
 * clean Plus Jakarta Sans typography, right-aligned tabular fare, and zero visual noise.
 */
export function RouteCard({
  route,
  hubShortName,
  commuterType,
  isPinned,
  darkMode = false,
  onTogglePin,
  onOpenReport,
  onViewMapPath,
}: RouteCardProps) {
  const [expanded, setExpanded] = useState(false);
  const t = getTheme(darkMode);
  const fare = commuterType === 'student' ? route.studentFare : route.regularFare;

  const modeBadge = (() => {
    if (route.mode === 'Rail') {
      return { icon: 'train-outline' as const, bg: t.pastelLavender, fg: t.accentText };
    }
    if (route.mode === 'Baby Bus') {
      return { icon: 'bus-outline' as const, bg: t.pastelPeach, fg: t.coralPill };
    }
    if (route.mode === 'Jeepney' || route.mode === 'Modern Jeep') {
      return { icon: 'car-outline' as const, bg: t.pastelMint, fg: t.successText };
    }
    return { icon: 'bus-outline' as const, bg: t.pastelSky, fg: '#0284C7' };
  })();

  const statusDotColor =
    route.status === 'smooth'
      ? '#10B981'
      : route.status === 'moderate'
      ? '#F59E0B'
      : '#F43F5E';

  return (
    <View style={[styles.wrapper, { borderBottomColor: t.border }]}>
      <TouchableOpacity
        activeOpacity={0.65}
        onPress={() => setExpanded((v) => !v)}
        style={styles.row}
      >
        <View style={[styles.iconCircle, { backgroundColor: modeBadge.bg }]}>
          <Ionicons name={modeBadge.icon} size={18} color={modeBadge.fg} />
        </View>

        <View style={styles.midCol}>
          <Text
            style={[styles.destText, { color: t.text }]}
            numberOfLines={expanded ? 3 : 1}
          >
            {route.destination}
          </Text>
          <View style={styles.metaLine}>
            <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />
            <Text style={[styles.subText, { color: t.textMuted }]} numberOfLines={1}>
              {route.mode} · {hubShortName ? `${hubShortName} · ` : ''}
              {route.gateOrBay} · ~{route.waitMins}m
            </Text>
          </View>
        </View>

        <View style={styles.rightCol}>
          <Text style={[styles.fareText, { color: t.text }]}>₱{fare}</Text>
          <TouchableOpacity
            onPress={() => onTogglePin(route.id)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons
              name={isPinned ? 'bookmark' : 'bookmark-outline'}
              size={15}
              color={isPinned ? t.accentText : t.textMuted}
            />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={[styles.drawer, { backgroundColor: t.surfaceMuted }]}>
          <Text style={[styles.detailLine, { color: t.textSecondary }]}>
            Via {route.via}
          </Text>
          <Text style={[styles.detailLine, { color: t.textMuted }]}>
            {route.is24Hours
              ? '24/7 Operations'
              : `First ${route.firstTrip} · Last ${route.lastTrip}`}
            {' · '}
            {route.confirmations} scouts · {formatTimeAgo(route.lastUpdatedIso)}
          </Text>
          {route.note ? (
            <Text style={[styles.noteLine, { color: t.accentText }]}>
              {route.note}
            </Text>
          ) : null}

          <View style={styles.actionsRow}>
            {onViewMapPath ? (
              <TouchableOpacity
                onPress={() => onViewMapPath(route)}
                style={[styles.primaryPill, { backgroundColor: t.accent }]}
              >
                <Text
                  style={[
                    styles.primaryPillText,
                    { color: darkMode ? '#111214' : '#FFFFFF' },
                  ]}
                >
                  Open on Map
                </Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              onPress={() => onOpenReport(route)}
              style={[styles.ghostPill, { backgroundColor: t.pillBg }]}
            >
              <Text style={[styles.ghostPillText, { color: t.text }]}>
                Report Queue
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    gap: 13,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  midCol: {
    flex: 1,
    gap: 4,
  },
  destText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 15,
    letterSpacing: -0.2,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  subText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    flex: 1,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 5,
  },
  fareText: {
    fontFamily: FONTS.sansBold,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  drawer: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
    gap: 4,
  },
  detailLine: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    lineHeight: 18,
  },
  noteLine: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  primaryPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: 'center',
  },
  primaryPillText: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  ghostPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: 'center',
  },
  ghostPillText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
});
