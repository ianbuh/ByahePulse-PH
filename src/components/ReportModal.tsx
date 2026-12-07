import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { QueueStatus, RouteBay } from '../types';
import { QUEUE_META } from '../utils/format';

interface ReportModalProps {
  visible: boolean;
  route: RouteBay | null;
  hubName: string;
  isOffline: boolean;
  onClose: () => void;
  onSubmit: (routeId: string, status: QueueStatus, note?: string) => void;
}

const STATUS_OPTIONS: QueueStatus[] = ['smooth', 'moderate', 'long', 'none'];

const QUICK_TAGS = [
  'Bus just arrived',
  'Standing room only',
  'Fast dispatch',
  'Raining outside',
  'Heavy rush hour',
];

export function ReportModal({
  visible,
  route,
  hubName,
  isOffline,
  onClose,
  onSubmit,
}: ReportModalProps) {
  const [selected, setSelected] = useState<QueueStatus>('moderate');
  const [note, setNote] = useState('');

  if (!route) return null;

  const handleConfirm = () => {
    onSubmit(route.id, selected, note.trim() || undefined);
    setNote('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>
                {hubName} · {route.gateOrBay}
              </Text>
              <Text style={styles.title}>{route.destination}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          {isOffline ? (
            <View style={styles.offlineNotice}>
              <Text style={styles.offlineNoticeText}>
                Offline Mode active — your report will update locally now and auto-sync
                to other commuters once signal returns.
              </Text>
            </View>
          ) : null}

          <Text style={styles.sectionLabel}>How is the line right now?</Text>
          <View style={styles.grid}>
            {STATUS_OPTIONS.map((key) => {
              const meta = QUEUE_META[key];
              const active = selected === key;
              return (
                <TouchableOpacity
                  key={key}
                  onPress={() => setSelected(key)}
                  style={[
                    styles.statusOption,
                    { backgroundColor: active ? meta.bg : '#F8FAFC' },
                    active && { borderColor: meta.dot, borderWidth: 2 },
                  ]}
                >
                  <View style={[styles.dot, { backgroundColor: meta.dot }]} />
                  <Text style={[styles.optionText, { color: active ? meta.text : '#334155' }]}>
                    {meta.shortLabel}
                  </Text>
                  <Text style={styles.optionSub}>~{meta.defaultWait}m</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>Quick commuter tip (optional)</Text>
          <View style={styles.tagsRow}>
            {QUICK_TAGS.map((tag) => (
              <TouchableOpacity
                key={tag}
                onPress={() => setNote(tag)}
                style={[styles.tagChip, note === tag && styles.tagChipActive]}
              >
                <Text
                  style={[styles.tagText, note === tag && styles.tagTextActive]}
                >
                  {tag}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Or type a short note (e.g., aircon bus loading now)..."
            placeholderTextColor="#94A3B8"
            style={styles.input}
            maxLength={100}
          />

          <TouchableOpacity style={styles.submitBtn} onPress={handleConfirm}>
            <Text style={styles.submitText}>
              {isOffline ? 'Queue Report Offline (+5 Karma)' : 'Post Live Update (+5 Karma)'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
    marginBottom: 2,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    padding: 6,
  },
  closeText: {
    fontSize: 18,
    color: '#64748B',
    fontWeight: '700',
  },
  offlineNotice: {
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  offlineNoticeText: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '600',
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  statusOption: {
    width: '48%',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  optionText: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  optionSub: {
    fontSize: 11,
    color: '#64748B',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  tagChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  tagChipActive: {
    backgroundColor: '#0F172A',
  },
  tagText: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '600',
  },
  tagTextActive: {
    color: '#FFFFFF',
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#0F172A',
    marginBottom: 16,
  },
  submitBtn: {
    backgroundColor: '#0284C7',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
