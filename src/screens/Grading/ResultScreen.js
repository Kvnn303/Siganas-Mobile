import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Animated, Easing, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, GRADE_INFO, FARM_LOCATION } from '../../theme/Theme';
import {
  TopBar, Card, DestinationBadge, LocationCard,
  PrimaryButton, OutlineButton, TextLinkButton,
} from '../../components/SharedComponents';
import { useSession } from '../../store/SessionContext';
import { usePrinter } from '../../store/PrinterContext';
import QRCode from 'react-native-qrcode-svg';
import PrinterSetupSheet from './PrinterSetupSheet';
import { printSinglePineappleEscPos } from '../../services/BluetoothPrintService';

export default function ResultScreen({ navigation, route }) {
  const result = route?.params ?? {
    grade: 'A', confidence: 94,
    diameter: 12.4, height: 18.2, weight: 1.4,
    colorScore: 92, shapeScore: 94, sizeScore: 91, defectScore: 98,
    notes: ['Warna kulit merata', 'Tidak ada tanda cacat'],
  };

  const { session, addScannedItem, assignToBox } = useSession();
  const { savedPrinter, reconnectSaved } = usePrinter();
  const uniqueId = React.useMemo(() => 'PN-' + Date.now().toString(36).toUpperCase(), []);

  // State untuk print
  const [showPrinterSheet, setShowPrinterSheet] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [printStatus, setPrintStatus] = useState(''); // pesan status cetak

  // Cari box aktif untuk grade ini — digunakan sebagai referensi sinkronisasi QR
  const activeBox      = session?.boxes?.find(b => b.grade === result.grade && !b.isClosed);
  const info           = GRADE_INFO[result?.grade] ?? GRADE_INFO['A'];
  const estimatedTotal = Math.round((info?.price ?? 3500) * (result?.weight ?? 1.5));

  // QR data nanas — sinkron dengan QR Box (berisi boxId sebagai referensi silang)
  const qrData = JSON.stringify({
    id:        uniqueId,
    grade:     result.grade,
    weight:    result.weight,
    boxId:     activeBox?.id ?? null,         // referensi ke box tempat nanas ini masuk
    kebun:     FARM_LOCATION.kebun,
    tujuan:    info.tujuan,
    collector: session?.collectorName ?? 'Petugas',
    ts:        Date.now(),
  });

  // ─── Animasi masuk ───────────────────────────────────────────────────────
  const slideAnim  = useRef(new Animated.Value(40)).current;
  const fadeAnim   = useRef(new Animated.Value(0)).current;
  const scaleAnim  = useRef(new Animated.Value(0.92)).current;
  const barAnims   = useRef([0, 0, 0, 0].map(() => new Animated.Value(0))).current;

  useEffect(() => {
    // Hero masuk
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 6, useNativeDriver: true }),
    ]).start();

    // Bar animasi bertahap
    const scores = [result.colorScore, result.shapeScore, result.sizeScore, result.defectScore];
    const delays = [200, 350, 500, 650];
    barAnims.forEach((anim, i) => {
      Animated.timing(anim, {
        toValue: (scores[i] ?? 90) / 100,
        duration: 700,
        delay: delays[i],
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,  // perlu untuk width %
      }).start();
    });
  }, []);

  // Handler cetak label nanas — langsung ke thermal printer ESC/POS
  const handlePrint = async () => {
    // Belum ada printer — buka sheet untuk pilih
    if (!savedPrinter) {
      setShowPrinterSheet(true);
      return;
    }

    setIsPrinting(true);
    setPrintStatus('Menghubungkan ke printer...');

    try {
      // Auto-reconnect ke printer tersimpan
      const connected = await reconnectSaved();
      if (!connected) {
        Alert.alert(
          'Printer Tidak Terhubung',
          `Tidak bisa terhubung ke "${savedPrinter.name}".\n\nPastikan printer menyala lalu coba lagi, atau pilih printer lain.`,
          [
            { text: 'Ganti Printer', onPress: () => setShowPrinterSheet(true) },
            { text: 'Coba Lagi', onPress: () => handlePrint() },
            { text: 'Batal', style: 'cancel' },
          ]
        );
        return;
      }

      setPrintStatus('Mencetak label...');

      const itemData = {
        id:         uniqueId,
        grade:      result.grade,
        weight:     result.weight,
        confidence: result.confidence,
        diameter:   result.diameter,
        height:     result.height,
        qrData:     qrData,
      };

      await printSinglePineappleEscPos(
        itemData,
        session,
        GRADE_INFO,
        FARM_LOCATION,
        activeBox?.id ?? null
      );

      setPrintStatus('Berhasil dicetak!');
      // Reset status setelah 2 detik
      setTimeout(() => setPrintStatus(''), 2000);

    } catch (e) {
      const msg = e?.message ?? 'Terjadi kesalahan saat mencetak.';
      // Jika error koneksi, tawarkan reconnect
      if (msg.toLowerCase().includes('connect') || msg.toLowerCase().includes('bluetooth')) {
        Alert.alert(
          'Koneksi Terputus',
          'Printer terputus. Pastikan printer menyala dan dalam jangkauan Bluetooth.',
          [
            { text: 'Hubungkan Ulang', onPress: () => handlePrint() },
            { text: 'Ganti Printer', onPress: () => setShowPrinterSheet(true) },
            { text: 'Batal', style: 'cancel' },
          ]
        );
      } else {
        Alert.alert('Gagal Cetak', msg);
      }
    } finally {
      setIsPrinting(false);
      if (printStatus === 'Mencetak label...') setPrintStatus('');
    }
  };

  const handleSave = (destination = 'cart') => {
    if (!session?.isActive) { navigation.navigate('CartSummary'); return; }
    // Simpan qrData ke item agar nanti bisa dicetak label-nya tanpa regenerate
    const itemToSave = {
      ...result,
      id:     uniqueId,
      qrData: qrData,           // ← QR data ter-embed, sinkron dengan format box
      boxId:  activeBox?.id ?? null,
      timestamp: new Date().toISOString(),
    };
    addScannedItem(itemToSave);
    if (activeBox) {
      assignToBox(itemToSave, activeBox.id);
      navigation.navigate(destination === 'scan' ? 'Scanner' : 'CartSummary');
    } else {
      Alert.alert('Error', 'Box aktif tidak ditemukan.');
    }
  };

  const AI_BARS = [
    { label: 'Analisis Warna',  key: 'colorScore',  icon: 'color-palette-outline', color: '#FFC107', desc: 'Keseragaman & kematangan warna kulit' },
    { label: 'Analisis Bentuk', key: 'shapeScore',  icon: 'shapes-outline',        color: '#4FC3F7', desc: 'Simetri & proporsi fisik' },
    { label: 'Analisis Ukuran', key: 'sizeScore',   icon: 'resize-outline',        color: '#81C784', desc: 'Diameter, tinggi & berat estimasi' },
    { label: 'Deteksi Cacat',   key: 'defectScore', icon: 'shield-checkmark-outline', color: '#CE93D8', desc: 'Noda, luka mekanis, deformasi' },
  ];

  const overallScore = Math.round(
    (result.colorScore + result.shapeScore + result.sizeScore + result.defectScore) / 4
  );

  return (
    <SafeAreaView style={styles.container}>
      <TopBar onBackPress={() => navigation.goBack()} title="Hasil Analisis AI" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* ── Hero Grade Card ── */}
        <Animated.View style={[
          styles.heroCard,
          { backgroundColor: info.color },
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }, { scale: scaleAnim }] },
        ]}>
          {/* Background pattern */}
          <View style={styles.heroPattern}>
            {[0.05, 0.1, 0.15].map((op, i) => (
              <View key={i} style={[styles.heroBubble, {
                opacity: op * 3, width: 80 + i * 60, height: 80 + i * 60,
                right: -20 + i * 5, top: -30 + i * 10,
              }]} />
            ))}
          </View>

          <View style={styles.heroContent}>
            <View style={styles.heroLeft}>
              <Text style={styles.heroGradeSmall}>HASIL GRADING</Text>
              <Text style={styles.heroGradeLetter}>Grade {result.grade}</Text>
              <Text style={styles.heroGradeLabel}>{info.label}</Text>
            </View>
            <View style={styles.heroRight}>
              {/* Confidence ring */}
              <View style={styles.confidenceRing}>
                <Text style={styles.confidenceValue}>{result.confidence}%</Text>
                <Text style={styles.confidenceLabel}>Keyakinan AI</Text>
              </View>
            </View>
          </View>

          {/* Overall score bar */}
          <View style={styles.overallScoreRow}>
            <Text style={styles.overallScoreLabel}>SKOR MUTU KESELURUHAN</Text>
            <View style={styles.overallScoreTrack}>
              <Animated.View style={[styles.overallScoreFill, {
                width: `${overallScore}%`,
                backgroundColor: 'rgba(255,255,255,0.9)',
              }]} />
            </View>
            <Text style={styles.overallScoreValue}>{overallScore}/100</Text>
          </View>

          {/* Badges */}
          <View style={styles.heroBadgeRow}>
            <View style={styles.heroBadge}>
              <Ionicons name="checkmark-circle" size={14} color={info.color} />
              <Text style={[styles.heroBadgeText, { color: info.color }]}>Terverifikasi AI</Text>
            </View>
            <View style={styles.heroBadge}>
              <Ionicons name="time-outline" size={14} color={info.color} />
              <Text style={[styles.heroBadgeText, { color: info.color }]}>
                {new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
              </Text>
            </View>
            <View style={styles.heroBadge}>
              <Ionicons name="hardware-chip-outline" size={14} color={info.color} />
              <Text style={[styles.heroBadgeText, { color: info.color }]}>YOLOv11</Text>
            </View>
          </View>
        </Animated.View>

        <DestinationBadge grade={result.grade} />
        <LocationCard />

        {/* ── Breakdown 4 Dimensi AI ── */}
        <Card style={{ marginBottom: 16 }}>
          <Text style={styles.sectionTitle}>Breakdown Analisis AI</Text>
          <Text style={styles.sectionSub}>4 dimensi evaluasi mutu model YOLOv11</Text>

          {AI_BARS.map((bar, i) => {
            const score = result[bar.key] ?? 90;
            return (
              <View key={bar.key} style={styles.aiBarsRow}>
                <View style={styles.aiBarHeader}>
                  <View style={styles.aiBarLabelLeft}>
                    <View style={[styles.aiBarIcon, { backgroundColor: bar.color + '22' }]}>
                      <Ionicons name={bar.icon} size={14} color={bar.color} />
                    </View>
                    <View>
                      <Text style={styles.aiBarLabel}>{bar.label}</Text>
                      <Text style={styles.aiBarDesc}>{bar.desc}</Text>
                    </View>
                  </View>
                  <Text style={[styles.aiBarScore, { color: bar.color }]}>{score}%</Text>
                </View>
                <View style={styles.aiBarTrack}>
                  <Animated.View style={[styles.aiBarFill, {
                    backgroundColor: bar.color,
                    width: barAnims[i].interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                  }]} />
                  {/* Grade marker garis */}
                  <View style={[styles.aiBarThreshold, { left: '80%' }]} />
                </View>
              </View>
            );
          })}

          {/* Legend threshold */}
          <View style={styles.thresholdLegend}>
            <View style={styles.thresholdLine} />
            <Text style={styles.thresholdText}>Batas minimum Grade A (80%)</Text>
          </View>
        </Card>

        {/* ── Detail Fisik ── */}
        <Card style={{ marginBottom: 16 }}>
          <Text style={styles.sectionTitle}>Parameter Fisik Terukur</Text>
          <View style={styles.physicalGrid}>
            <PhysicalItem icon="resize-outline"       label="Diameter"   value={`${result.diameter} cm`} color="#4FC3F7" />
            <PhysicalItem icon="swap-vertical-outline" label="Tinggi"     value={`${result.height} cm`}   color="#81C784" />
            <PhysicalItem icon="scale-outline"         label="Berat Est." value={`${result.weight} kg`}   color="#FFC107" />
          </View>
        </Card>

        {/* ── Catatan AI ── */}
        <Card style={{ marginBottom: 16 }}>
          <Text style={styles.sectionTitle}>Catatan Analisis Model</Text>
          {(result.notes ?? []).map((note, i) => (
            <View key={i} style={styles.noteRow}>
              <View style={[styles.noteDot, { backgroundColor: info.color }]} />
              <Text style={styles.noteText}>{note}</Text>
            </View>
          ))}
          <View style={[styles.noteRow, { marginTop: 6, opacity: 0.6 }]}>
            <Ionicons name="information-circle-outline" size={14} color={COLORS.textGray} />
            <Text style={[styles.noteText, { fontStyle: 'italic', color: COLORS.textGray, marginLeft: 6 }]}>
              {info.desc}
            </Text>
          </View>
        </Card>

        {/* ── Estimasi Harga ── */}
        <Card style={{ marginBottom: 16 }}>
          <Text style={styles.sectionTitle}>Estimasi Nilai Ekonomi</Text>
          <View style={styles.priceGrid}>
            <View style={styles.priceItem}>
              <Text style={styles.priceItemLabel}>Harga Acuan / Kg</Text>
              <Text style={styles.priceItemValue}>Rp {info.price.toLocaleString('id-ID')}</Text>
            </View>
            <View style={styles.priceDivider} />
            <View style={styles.priceItem}>
              <Text style={styles.priceItemLabel}>Estimasi Nilai</Text>
              <Text style={[styles.priceItemValue, { color: COLORS.primaryGreen }]}>
                Rp {estimatedTotal.toLocaleString('id-ID')}
              </Text>
            </View>
          </View>
          <View style={styles.priceNote}>
            <Ionicons name="trending-up-outline" size={14} color={COLORS.primaryGreen} />
            <Text style={styles.priceNoteText}>
              Berdasarkan harga komoditas aktif {new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
            </Text>
          </View>
        </Card>

        {/* ── QR Code + Tombol Print ── */}
        <View style={[styles.qrCard, { borderColor: info.color }]}>
          <View style={[styles.qrGradeBadge, { backgroundColor: info.color }]}>
            <Text style={styles.qrGradeText}>G{result.grade}</Text>
          </View>
          <QRCode value={qrData} size={110} color={info.color} backgroundColor="transparent" />
          <View style={styles.qrInfo}>
            <Text style={styles.qrId}>{uniqueId}</Text>
            <Text style={styles.qrSub}>Grade {result.grade} • {result.weight} kg • {info.tujuan}</Text>
            <Text style={styles.qrSub2}>Scan untuk verifikasi penerimaan di {info.tujuan.toLowerCase()}</Text>
          </View>

          {/* Tombol Print Label */}
          <TouchableOpacity
            style={[styles.printBtn, { borderColor: info.color }]}
            onPress={handlePrint}
            activeOpacity={0.8}
            disabled={isPrinting}
          >
            {isPrinting ? (
              <ActivityIndicator size="small" color={info.color} />
            ) : (
              <Ionicons name="print-outline" size={18} color={info.color} />
            )}
            <Text style={[styles.printBtnText, { color: info.color }]}>
              {isPrinting ? (printStatus || 'Memproses...') : savedPrinter ? 'Cetak Label Nanas' : 'Hubungkan Printer & Cetak'}
            </Text>
            {!savedPrinter && !isPrinting && (
              <Ionicons name="bluetooth-outline" size={14} color={info.color} />
            )}
          </TouchableOpacity>
        </View>

        {/* ── Aksi ── */}
        <PrimaryButton title="SIMPAN & PINDAI LAGI" icon="scan-outline" style={{ marginBottom: 12 }} onPress={() => handleSave('scan')} />
        <OutlineButton title="SIMPAN & KE KERANJANG" icon="basket-outline" style={{ marginBottom: 12 }} onPress={() => handleSave('cart')} />
        <TextLinkButton
          title="Grade tidak sesuai? Koreksi manual"
          color={COLORS.textGray}
          onPress={() => Alert.alert('Koreksi Manual', 'Fitur koreksi manual oleh petugas lapangan akan segera tersedia di versi berikutnya.')}
        />
        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Printer Setup Sheet */}
      <PrinterSetupSheet
        visible={showPrinterSheet}
        onClose={() => setShowPrinterSheet(false)}
        onConnected={() => {
          setShowPrinterSheet(false);
          // Langsung cetak setelah printer terhubung
          setTimeout(() => handlePrint(), 400);
        }}
      />
    </SafeAreaView>
  );
}

// ─── Sub-komponen ─────────────────────────────────────────────────────────────
function PhysicalItem({ icon, label, value, color }) {
  return (
    <View style={styles.physicalItem}>
      <View style={[styles.physicalIcon, { backgroundColor: color + '22' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.physicalValue}>{value}</Text>
      <Text style={styles.physicalLabel}>{label}</Text>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bgLight },
  scrollContent: { padding: 16, paddingBottom: 40 },

  // Hero
  heroCard: {
    borderRadius: 20, padding: 22, marginBottom: 18, overflow: 'hidden',
    elevation: 6, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
  },
  heroPattern: { position: 'absolute', top: 0, right: 0, bottom: 0, width: 160, overflow: 'hidden' },
  heroBubble: {
    position: 'absolute', borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  heroContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  heroLeft: { flex: 1 },
  heroGradeSmall: { color: 'rgba(255,255,255,0.75)', fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 4 },
  heroGradeLetter: { color: COLORS.white, fontSize: 38, fontWeight: '900', lineHeight: 42 },
  heroGradeLabel: { color: 'rgba(255,255,255,0.9)', fontSize: 14, fontWeight: '600', marginTop: 4 },
  heroRight: { alignItems: 'center' },
  confidenceRing: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: 'rgba(0,0,0,0.2)', alignItems: 'center', justifyContent: 'center',
    borderWidth: 3, borderColor: 'rgba(255,255,255,0.5)',
  },
  confidenceValue: { color: COLORS.white, fontSize: 22, fontWeight: '900' },
  confidenceLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 9, fontWeight: '700', marginTop: 1 },

  overallScoreRow: { marginBottom: 14 },
  overallScoreLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 9, fontWeight: '700', letterSpacing: 0.8, marginBottom: 6 },
  overallScoreTrack: {
    height: 6, backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 3, overflow: 'hidden', marginBottom: 4,
  },
  overallScoreFill: { height: '100%', borderRadius: 3 },
  overallScoreValue: { color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '800', textAlign: 'right' },

  heroBadgeRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  heroBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20,
  },
  heroBadgeText: { fontSize: 11, fontWeight: '700' },

  // Section headers
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textDark, marginBottom: 3 },
  sectionSub: { fontSize: 11, color: COLORS.textGray, marginBottom: 14, fontWeight: '500' },

  // AI Bars
  aiBarsRow: { marginBottom: 14 },
  aiBarHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  aiBarLabelLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  aiBarIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  aiBarLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textDark },
  aiBarDesc: { fontSize: 10, color: COLORS.textGray, fontWeight: '500' },
  aiBarScore: { fontSize: 16, fontWeight: '900', minWidth: 42, textAlign: 'right' },
  aiBarTrack: {
    height: 8, backgroundColor: COLORS.border, borderRadius: 4,
    overflow: 'hidden', position: 'relative',
  },
  aiBarFill: { height: '100%', borderRadius: 4 },
  aiBarThreshold: {
    position: 'absolute', top: 0, bottom: 0, width: 2,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  thresholdLegend: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginTop: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  thresholdLine: { width: 16, height: 2, backgroundColor: 'rgba(0,0,0,0.3)' },
  thresholdText: { fontSize: 10, color: COLORS.textGray, fontWeight: '500' },

  // Physical
  physicalGrid: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 4 },
  physicalItem: { alignItems: 'center', flex: 1 },
  physicalIcon: {
    width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  physicalValue: { fontSize: 17, fontWeight: '900', color: COLORS.textDark, marginBottom: 3 },
  physicalLabel: { fontSize: 11, color: COLORS.textGray, fontWeight: '600' },

  // Notes
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  noteDot: { width: 7, height: 7, borderRadius: 4, marginTop: 5, marginRight: 10, flexShrink: 0 },
  noteText: { flex: 1, fontSize: 13, color: COLORS.textDark, lineHeight: 19 },

  // Price
  priceGrid: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  priceItem: { flex: 1, alignItems: 'center' },
  priceItemLabel: { fontSize: 10, fontWeight: '700', color: COLORS.textGray, letterSpacing: 0.5, marginBottom: 4 },
  priceItemValue: { fontSize: 22, fontWeight: '900', color: COLORS.textDark },
  priceDivider: { width: 1, height: 40, backgroundColor: COLORS.border, marginHorizontal: 10 },
  priceNote: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border },
  priceNoteText: { fontSize: 11, color: COLORS.textGray, fontWeight: '500', flex: 1 },

  // QR
  qrCard: {
    backgroundColor: COLORS.white, borderRadius: 18, padding: 22, marginBottom: 22,
    alignItems: 'center', borderWidth: 2, borderStyle: 'dashed',
    elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8,
  },
  qrGradeBadge: {
    position: 'absolute', top: 12, left: 12,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8,
  },
  qrGradeText: { color: COLORS.white, fontSize: 13, fontWeight: '900' },
  qrInfo: { alignItems: 'center', marginTop: 14 },
  qrId: { fontSize: 17, fontWeight: '900', color: COLORS.textDark, letterSpacing: 0.5 },
  qrSub: { fontSize: 12, color: COLORS.textGray, marginTop: 4 },
  qrSub2: { fontSize: 11, color: COLORS.textGray, textAlign: 'center', marginTop: 3 },

  // Print button (di dalam QR Card)
  printBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 16,
    paddingVertical: 11,
    paddingHorizontal: 22,
    borderRadius: 12,
    borderWidth: 1.5,
    backgroundColor: COLORS.white,
    width: '100%',
  },
  printBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
