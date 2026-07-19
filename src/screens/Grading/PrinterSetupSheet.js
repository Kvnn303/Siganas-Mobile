import React, { useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Pressable,
  Animated,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/Theme';
import { usePrinter } from '../../store/PrinterContext';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const SHEET_MAX_HEIGHT = SCREEN_HEIGHT * 0.78;
const LIST_MAX_HEIGHT = SCREEN_HEIGHT * 0.35;

/**
 * Modal bottom sheet untuk scan & pilih Bluetooth printer.
 *
 * Props:
 *   visible       {boolean}  — tampilkan modal
 *   onClose       {fn}       — callback menutup modal
 *   onConnected   {fn}       — callback setelah berhasil connect (opsional)
 */
export default function PrinterSetupSheet({ visible, onClose, onConnected }) {
  const {
    savedPrinter,
    isConnecting,
    pairedDevices,
    scanLoading,
    scanDevices,
    connectPrinter,
    forgetPrinter,
  } = usePrinter();

  // Animasi pulse untuk scanning state
  const pulseAnim = useRef(new Animated.Value(1)).current;
  // Animasi fade backdrop
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      scanDevices();
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }).start();
    } else {
      backdropOpacity.setValue(0);
    }
  }, [visible]);

  // Pulse loop saat scanLoading
  useEffect(() => {
    if (scanLoading) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.18, duration: 700, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  }, [scanLoading]);

  const handleSelectDevice = useCallback(async (device) => {
    const success = await connectPrinter(device);
    if (success && onConnected) {
      onConnected();
    }
  }, [connectPrinter, onConnected]);

  const DeviceItem = useCallback(({ item }) => {
    const isSaved = savedPrinter?.address === item.address;
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const onPressIn = () => {
      Animated.spring(scaleAnim, { toValue: 0.97, useNativeDriver: true, speed: 20 }).start();
    };
    const onPressOut = () => {
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, speed: 20 }).start();
    };

    return (
      <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
        <TouchableOpacity
          style={[styles.deviceRow, isSaved && styles.deviceRowSaved]}
          onPress={() => handleSelectDevice(item)}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          disabled={isConnecting}
          activeOpacity={1}
        >
          {/* Ikon device */}
          <View style={[styles.deviceIcon, isSaved && styles.deviceIconSaved]}>
            <Ionicons
              name={isSaved ? 'print' : 'print-outline'}
              size={20}
              color={isSaved ? COLORS.white : COLORS.primaryGreen}
            />
          </View>

          {/* Info device */}
          <View style={styles.deviceInfo}>
            <Text style={styles.deviceName} numberOfLines={1}>
              {item.name || 'Printer Tidak Bernama'}
            </Text>
            <Text style={styles.deviceAddr} numberOfLines={1}>
              {item.address}
            </Text>
          </View>

          {/* Status kanan */}
          {isSaved ? (
            <View style={styles.savedBadge}>
              <Ionicons name="checkmark-circle" size={14} color={COLORS.primaryGreen} />
              <Text style={styles.savedText}>Aktif</Text>
            </View>
          ) : (
            <View style={styles.connectHint}>
              <Text style={styles.connectHintText}>Hubungkan</Text>
              <Ionicons name="chevron-forward" size={14} color={COLORS.primaryGreen} />
            </View>
          )}
        </TouchableOpacity>
      </Animated.View>
    );
  }, [savedPrinter, isConnecting, handleSelectDevice]);

  const renderDevice = useCallback(({ item }) => <DeviceItem item={item} />, [DeviceItem]);

  const keyExtractor = useCallback((item) => item.address, []);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      {/* Backdrop animasi */}
      <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      {/* Sheet */}
      <View style={styles.sheet}>
        {/* Handle bar */}
        <View style={styles.handle} />

        {/* Header */}
        <View style={styles.sheetHeader}>
          <View style={styles.headerIcon}>
            <Ionicons name="bluetooth" size={18} color={COLORS.primaryGreen} />
          </View>
          <View style={styles.headerText}>
            <Text style={styles.sheetTitle}>Pilih Printer Bluetooth</Text>
            <Text style={styles.sheetSub}>Pilih printer yang sudah di-pair di pengaturan HP</Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="close" size={20} color={COLORS.textGray} />
          </TouchableOpacity>
        </View>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Printer tersimpan */}
        {savedPrinter && (
          <View style={styles.savedSection}>
            <Text style={styles.sectionLabel}>PRINTER AKTIF</Text>
            <View style={styles.savedPrinterCard}>
              <View style={styles.savedPrinterIconWrap}>
                <Ionicons name="print" size={22} color={COLORS.white} />
              </View>
              <View style={styles.savedPrinterInfo}>
                <Text style={styles.savedPrinterName} numberOfLines={1}>
                  {savedPrinter.name}
                </Text>
                <Text style={styles.savedPrinterAddr} numberOfLines={1}>
                  {savedPrinter.address}
                </Text>
              </View>
              <TouchableOpacity onPress={forgetPrinter} style={styles.forgetBtn}>
                <Ionicons name="swap-horizontal-outline" size={14} color={COLORS.textGray} />
                <Text style={styles.forgetBtnText}>Ganti</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Daftar perangkat */}
        <View style={styles.listSection}>
          {/* List header dengan jumlah device */}
          <View style={styles.listHeader}>
            <View style={styles.listHeaderLeft}>
              <Text style={styles.sectionLabel}>PERANGKAT TERSEDIA</Text>
              {!scanLoading && pairedDevices.length > 0 && (
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>{pairedDevices.length}</Text>
                </View>
              )}
            </View>
            <TouchableOpacity
              onPress={scanDevices}
              disabled={scanLoading}
              style={styles.refreshBtn}
              activeOpacity={0.7}
            >
              {scanLoading ? (
                <ActivityIndicator size="small" color={COLORS.primaryGreen} />
              ) : (
                <>
                  <Ionicons name="refresh-outline" size={16} color={COLORS.primaryGreen} />
                  <Text style={styles.refreshText}>Refresh</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Konten list */}
          {scanLoading ? (
            <View style={styles.scanningState}>
              <Animated.View style={[styles.pulseRing, { transform: [{ scale: pulseAnim }] }]}>
                <View style={styles.pulseInner}>
                  <Ionicons name="bluetooth" size={28} color={COLORS.primaryGreen} />
                </View>
              </Animated.View>
              <Text style={styles.scanningTitle}>Mencari Perangkat...</Text>
              <Text style={styles.scanningText}>
                Pastikan Bluetooth aktif dan printer sudah di-pair
              </Text>
            </View>
          ) : pairedDevices.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name="bluetooth-outline" size={32} color={COLORS.textGray} />
              </View>
              <Text style={styles.emptyText}>Tidak Ada Perangkat</Text>
              <Text style={styles.emptySubText}>
                Pair printer dulu di Pengaturan → Bluetooth{'\n'}lalu tekan Refresh di atas
              </Text>
              <TouchableOpacity style={styles.retryBtn} onPress={scanDevices} activeOpacity={0.85}>
                <Ionicons name="refresh" size={16} color={COLORS.white} />
                <Text style={styles.retryBtnText}>Coba Lagi</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <FlatList
              data={pairedDevices}
              keyExtractor={keyExtractor}
              renderItem={renderDevice}
              showsVerticalScrollIndicator={true}
              style={styles.flatList}
              contentContainerStyle={styles.flatListContent}
              indicatorStyle="black"
              bounces={false}
            />
          )}
        </View>

        {/* Loading overlay saat connecting */}
        {isConnecting && (
          <View style={styles.connectingOverlay}>
            <View style={styles.connectingCard}>
              <ActivityIndicator size="large" color={COLORS.primaryGreen} />
              <Text style={styles.connectingTitle}>Menghubungkan...</Text>
              <Text style={styles.connectingText}>Sedang terhubung ke printer Bluetooth</Text>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingBottom: 36,
    maxHeight: SHEET_MAX_HEIGHT,
    elevation: 20,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -6 },
  },
  handle: {
    width: 44,
    height: 5,
    backgroundColor: '#DDE1E7',
    borderRadius: 3,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 18,
  },

  // ── Header ──
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 10,
  },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#E6F4EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1 },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textDark,
    marginBottom: 2,
  },
  sheetSub: {
    fontSize: 11,
    color: COLORS.textGray,
    lineHeight: 15,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.bgLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginBottom: 16,
  },

  // ── Printer Tersimpan ──
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textGray,
    letterSpacing: 1,
  },
  savedSection: {
    marginBottom: 16,
  },
  savedPrinterCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FAF5',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.5,
    borderColor: COLORS.primaryGreen,
    marginTop: 8,
    gap: 10,
  },
  savedPrinterIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.primaryGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedPrinterInfo: {
    flex: 1,
  },
  savedPrinterName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textDark,
    marginBottom: 2,
  },
  savedPrinterAddr: {
    fontSize: 10,
    color: COLORS.textGray,
    fontFamily: 'monospace',
  },
  forgetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.white,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  forgetBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textGray,
  },

  // ── List Section ──
  listSection: {
    flex: 1,
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  listHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countBadge: {
    backgroundColor: COLORS.primaryGreen,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  countBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.white,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6F4EE',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    minWidth: 80,
    justifyContent: 'center',
  },
  refreshText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryGreen,
  },
  flatList: {
    maxHeight: LIST_MAX_HEIGHT,
  },
  flatListContent: {
    paddingBottom: 4,
  },

  // ── Device Row ──
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: COLORS.bgLight,
    borderRadius: 14,
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    gap: 10,
  },
  deviceRowSaved: {
    borderColor: COLORS.primaryGreen,
    backgroundColor: '#F0FAF5',
  },
  deviceIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#E6F4EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceIconSaved: {
    backgroundColor: COLORS.primaryGreen,
  },
  deviceInfo: {
    flex: 1,
  },
  deviceName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textDark,
    marginBottom: 2,
  },
  deviceAddr: {
    fontSize: 10,
    color: COLORS.textGray,
    fontFamily: 'monospace',
  },
  savedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6F4EE',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
  },
  savedText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryGreen,
  },
  connectHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  connectHintText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primaryGreen,
  },

  // ── Scanning State ──
  scanningState: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 12,
  },
  pulseRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E6F4EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#C5E8D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanningTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textDark,
  },
  scanningText: {
    fontSize: 12,
    color: COLORS.textGray,
    textAlign: 'center',
    lineHeight: 18,
  },

  // ── Empty State ──
  emptyState: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 8,
  },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.bgLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textDark,
  },
  emptySubText: {
    fontSize: 12,
    color: COLORS.textGray,
    textAlign: 'center',
    lineHeight: 19,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    backgroundColor: COLORS.primaryGreen,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 12,
  },
  retryBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 14,
  },

  // ── Connecting Overlay ──
  connectingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  connectingCard: {
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 28,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    minWidth: 200,
  },
  connectingTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textDark,
  },
  connectingText: {
    fontSize: 12,
    color: COLORS.textGray,
    textAlign: 'center',
  },
});
