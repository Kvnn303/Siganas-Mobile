import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, StatusBar,
  Alert, ActivityIndicator, Linking, AppState, Animated, Easing,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/Theme';
import { PrimaryButton, TextLinkButton } from '../../components/SharedComponents';
import { useSession } from '../../store/SessionContext';

// ─── Simulasi variasi deteksi yang realistis ─────────────────────────────────
const DETECTION_VARIANTS = [
  { grade: 'A', confidence: 96, diameter: 13.1, height: 19.2, weight: 1.6,
    colorScore: 94, shapeScore: 97, sizeScore: 98, defectScore: 99,
    notes: ['Warna kuning keemasan merata sempurna', 'Mahkota tegak simetris khas Nanas Madu', 'Tidak ada cacat permukaan atau luka mekanis'] },
  { grade: 'A', confidence: 94, diameter: 12.8, height: 18.7, weight: 1.5,
    colorScore: 91, shapeScore: 95, sizeScore: 96, defectScore: 97,
    notes: ['Warna cerah merata, layak ekspor', 'Bentuk proporsional ideal', 'Permukaan kulit mulus tanpa noda'] },
  { grade: 'B', confidence: 91, diameter: 11.4, height: 16.8, weight: 1.2,
    colorScore: 82, shapeScore: 88, sizeScore: 79, defectScore: 95,
    notes: ['Warna belum sepenuhnya merata (30% kehijauan)', 'Ukuran sedikit di bawah standar ekspor', 'Kondisi fisik baik, layak ritel modern'] },
  { grade: 'B', confidence: 88, diameter: 11.9, height: 17.3, weight: 1.3,
    colorScore: 85, shapeScore: 86, sizeScore: 83, defectScore: 91,
    notes: ['Sedikit variasi warna di bagian pangkal', 'Bentuk asimetris minor tidak mengurangi kualitas', 'Layak supermarket/pasar swalayan'] },
  { grade: 'C', confidence: 85, diameter: 10.2, height: 14.5, weight: 0.9,
    colorScore: 71, shapeScore: 74, sizeScore: 62, defectScore: 88,
    notes: ['Warna hijau dominan, belum matang optimal', 'Ukuran kecil di bawah standar ritel', 'Cocok untuk pasar tradisional atau olahan'] },
  { grade: 'A', confidence: 97, diameter: 13.5, height: 19.8, weight: 1.7,
    colorScore: 98, shapeScore: 96, sizeScore: 99, defectScore: 99,
    notes: ['Kualitas premium — tertinggi batch ini', 'Warna kuning sempurna, aroma kuat', 'Ukuran jumbo masuk kategori super ekspor'] },
];

function pickRandomDetection() {
  return DETECTION_VARIANTS[Math.floor(Math.random() * DETECTION_VARIANTS.length)];
}

export default function CameraScreen({ navigation }) {
  const isFocused = useIsFocused();
  const [appState, setAppState] = useState(AppState.currentState);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState('back');
  const [torchOn, setTorchOn] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const [targetType, setTargetType] = useState('nanas');

  // ─── State AI ─────────────────────────────────────────────────────────────
  const [isScanning, setIsScanning] = useState(false);
  const [scanPhase, setScanPhase] = useState('idle'); // idle | scanning | processing | done
  const [liveConfidence, setLiveConfidence] = useState(94);
  const [liveDetection, setLiveDetection] = useState(DETECTION_VARIANTS[0]);
  const [processingStep, setProcessingStep] = useState(0);

  const { session, incrementScanCount } = useSession();

  // ─── Animasi ──────────────────────────────────────────────────────────────
  const laserAnim    = useRef(new Animated.Value(0)).current;
  const pulseAnim    = useRef(new Animated.Value(1)).current;
  const fadeInAnim   = useRef(new Animated.Value(0)).current;
  const confBarAnim  = useRef(new Animated.Value(0)).current;
  const cornerAnim   = useRef(new Animated.Value(0)).current;

  // Laser sweep loop
  useEffect(() => {
    const laser = Animated.loop(
      Animated.sequence([
        Animated.timing(laserAnim, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true }),
        Animated.timing(laserAnim, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    laser.start();
    return () => laser.stop();
  }, []);

  // Pulse pada detection box saat terdeteksi
  useEffect(() => {
    if (targetType !== 'nanas') return;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.015, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [targetType]);

  // Corner blink saat scanning
  useEffect(() => {
    if (scanPhase !== 'scanning') return;
    const blink = Animated.loop(
      Animated.sequence([
        Animated.timing(cornerAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
        Animated.timing(cornerAnim, { toValue: 0.3, duration: 250, useNativeDriver: true }),
      ])
    );
    blink.start();
    return () => blink.stop();
  }, [scanPhase]);

  // Live confidence fluctuation
  useEffect(() => {
    const interval = setInterval(() => {
      setLiveDetection(prev => ({
        ...prev,
        confidence: Math.floor(Math.random() * 7) + 91,  // 91–97
        colorScore: Math.min(99, prev.colorScore + Math.floor(Math.random() * 5) - 2),
      }));
      setLiveConfidence(c => Math.floor(Math.random() * 7) + 91);
    }, 1100);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', s => setAppState(s));
    return () => sub.remove();
  }, []);

  // ─── Permission states ────────────────────────────────────────────────────
  if (!permission) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }]}>
        <ActivityIndicator size="large" color={COLORS.primaryYellow} />
        <Text style={{ color: COLORS.white, marginTop: 16, fontSize: 15, fontWeight: '700' }}>Menyiapkan Sensor Kamera...</Text>
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', padding: 30 }]}>
        <Ionicons name="camera-outline" size={56} color={COLORS.primaryGreen} style={{ alignSelf: 'center', marginBottom: 20 }} />
        <Text style={{ textAlign: 'center', marginBottom: 8, fontSize: 18, fontWeight: '700', color: COLORS.textDark }}>Akses Kamera Diperlukan</Text>
        <Text style={{ textAlign: 'center', marginBottom: 25, fontSize: 15, color: COLORS.textGray }}>SiGanas membutuhkan kamera untuk memindai dan menilai mutu buah nanas secara otomatis.</Text>
        <PrimaryButton title="Beri Izin Kamera" onPress={async () => {
          const result = await requestPermission();
          if (!result?.granted) Alert.alert('Izin Kamera Dibutuhkan', 'Aktifkan izin kamera di Pengaturan HP.', [{ text: 'Batal' }, { text: 'Buka Pengaturan', onPress: Linking.openSettings }]);
        }} icon="camera" />
        <View style={{ height: 12 }} />
        <TextLinkButton title="Kembali" onPress={() => navigation.goBack()} color={COLORS.textGray} />
      </SafeAreaView>
    );
  }

  // ─── Capture handler dengan simulasi pipeline AI ─────────────────────────
  const handleCapture = async () => {
    if (session?.targetAmount > 0 && session.scanCount >= session.targetAmount) {
      Alert.alert('Sesi Selesai', `Target ${session.targetAmount} buah sudah terpenuhi!`,
        [{ text: 'Ke Keranjang', onPress: () => navigation.navigate('CartSummary') }]);
      return;
    }

    if (targetType === 'other') {
      Alert.alert('Objek Tidak Dikenali', 'YOLOv11 tidak menemukan nanas dalam frame.\nArahkan kamera ke buah nanas.', [{ text: 'Mengerti' }]);
      return;
    }

    const finalDetection = pickRandomDetection();

    // ── Phase 1: Scanning (laser + corner blink) ──
    setScanPhase('scanning');
    setIsScanning(true);

    await new Promise(r => setTimeout(r, 700));

    // ── Phase 2: Processing (step by step) ──
    setScanPhase('processing');
    const steps = ['Mendeteksi objek...', 'Menganalisis warna kulit...', 'Mengukur dimensi fisik...', 'Menilai cacat permukaan...', 'Menentukan grade...'];
    for (let i = 0; i < steps.length; i++) {
      setProcessingStep(i);
      await new Promise(r => setTimeout(r, 280));
    }

    // ── Phase 3: Done → Navigate ──
    setScanPhase('done');
    await new Promise(r => setTimeout(r, 200));
    setIsScanning(false);
    setScanPhase('idle');
    setProcessingStep(0);

    incrementScanCount();
    navigation.navigate('Result', {
      grade: finalDetection.grade,
      confidence: finalDetection.confidence,
      diameter: finalDetection.diameter,
      height: finalDetection.height,
      weight: finalDetection.weight,
      colorScore: finalDetection.colorScore,
      shapeScore: finalDetection.shapeScore,
      sizeScore: finalDetection.sizeScore,
      defectScore: finalDetection.defectScore,
      notes: finalDetection.notes,
    });
  };

  const cameraActive = isFocused && appState === 'active';

  const laserTranslate = laserAnim.interpolate({ inputRange: [0, 1], outputRange: [-150, 150] });
  const cornerOpacity  = scanPhase === 'scanning' ? cornerAnim : new Animated.Value(1);

  const PROCESSING_STEPS = ['Mendeteksi objek...', 'Menganalisis warna kulit...', 'Mengukur dimensi fisik...', 'Menilai cacat permukaan...', 'Menentukan grade...'];

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <StatusBar barStyle="light-content" />

      {cameraActive && (
        <CameraView style={StyleSheet.absoluteFillObject} facing={facing} enableTorch={torchOn} />
      )}

      {/* Dark overlay gradient top */}
      <View style={styles.topGradient} pointerEvents="none" />

      {/* ── Header ── */}
      <SafeAreaView style={styles.camHeader}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.camIconBtn}>
          <Ionicons name="close" size={22} color={COLORS.white} />
          <Text style={styles.camTextBtn}>KEMBALI</Text>
        </TouchableOpacity>

        <View style={{ alignItems: 'center' }}>
          <Text style={styles.camTextCenter}>AI Grading Nanas</Text>
          <View style={styles.aiBadge}>
            <View style={styles.aiDot} />
            <Text style={styles.aiBadgeText}>YOLOv11 AKTIF</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TouchableOpacity onPress={() => setFacing(p => p === 'back' ? 'front' : 'back')} style={styles.camIconBtn}>
            <Ionicons name="camera-reverse-outline" size={22} color={COLORS.primaryYellow} />
            <Text style={styles.camTextBtn}>BALIK</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setTorchOn(!torchOn)} style={styles.camIconBtn}>
            <Ionicons name={torchOn ? 'flash' : 'flash-outline'} size={22} color={torchOn ? COLORS.primaryYellow : COLORS.white} />
            <Text style={styles.camTextBtn}>{torchOn ? 'MATI' : 'FLASH'}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* ── Session Banner ── */}
      {session?.isActive && (
        <View style={styles.sessionBanner}>
          <Text style={styles.sessionBannerText}>{session.collectorName}</Text>
          <View style={styles.scanCountBadge}>
            <Ionicons name="scan-outline" size={12} color={COLORS.textDark} />
            <Text style={styles.scanCountText}>
              {session.scanCount}{session.targetAmount > 0 ? ` / ${session.targetAmount}` : ''}
            </Text>
          </View>
        </View>
      )}

      {/* ── Panduan posisi ── */}
      <Text style={styles.camGuideText}>Posisikan 1 buah nanas di tengah kotak</Text>

      {/* ── Focus Frame + AI Overlay ── */}
      <View style={styles.camFocusFrame} pointerEvents="none">
        {/* Corner markers animasi */}
        {['TL', 'TR', 'BL', 'BR'].map(pos => (
          <Animated.View key={pos} style={[styles.camCorner, styles[`corner${pos}`], { opacity: cornerOpacity }]} />
        ))}

        {/* Laser sweep */}
        {!isScanning && (
          <Animated.View style={[styles.laserLine, { transform: [{ translateY: laserTranslate }] }]} />
        )}

        {/* Detection box saat nanas terdeteksi */}
        {targetType === 'nanas' && !isScanning && (
          <Animated.View style={[styles.detectionBox, { transform: [{ scale: pulseAnim }] }]}>
            {/* Label deteksi atas */}
            <View style={styles.detectionTopLabel}>
              <View style={styles.detectionDot} />
              <Text style={styles.detectionLabelText}>Nanas Madu • {liveConfidence}%</Text>
            </View>
            {/* Confidence bar bawah */}
            <View style={styles.detectionBottomBar}>
              <View style={[styles.confBarFill, { width: `${liveConfidence}%` }]} />
            </View>
          </Animated.View>
        )}

        {/* Tidak terdeteksi */}
        {targetType === 'other' && (
          <View style={styles.notDetectedOverlay}>
            <Ionicons name="close-circle-outline" size={28} color="#FF3B30" />
            <Text style={styles.notDetectedText}>Bukan Nanas — Diabaikan</Text>
          </View>
        )}
      </View>

      {/* ── Processing overlay ── */}
      {scanPhase === 'processing' && (
        <View style={styles.processingOverlay}>
          <View style={styles.processingCard}>
            <ActivityIndicator size="large" color={COLORS.primaryYellow} style={{ marginBottom: 16 }} />
            <Text style={styles.processingTitle}>Menganalisis Mutu AI...</Text>
            <View style={styles.processingSteps}>
              {PROCESSING_STEPS.map((step, i) => (
                <View key={i} style={styles.processingStepRow}>
                  {i < processingStep ? (
                    <Ionicons name="checkmark-circle" size={16} color="#00E676" />
                  ) : i === processingStep ? (
                    <ActivityIndicator size="small" color={COLORS.primaryYellow} style={{ width: 16 }} />
                  ) : (
                    <View style={styles.stepDotEmpty} />
                  )}
                  <Text style={[styles.processingStepText, i === processingStep && styles.processingStepActive]}>
                    {step}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}

      {/* ── Live AI Stats Panel ── */}
      {targetType === 'nanas' && !isScanning && (
        <View style={styles.aiStatsPanel}>
          <Text style={styles.aiStatsPanelTitle}>LIVE AI INFERENCE</Text>
          <View style={styles.aiStatsRow}>
            <AiMiniBar label="Warna" value={liveDetection.colorScore} color="#FFC107" />
            <AiMiniBar label="Bentuk" value={liveDetection.shapeScore} color="#4FC3F7" />
            <AiMiniBar label="Ukuran" value={liveDetection.sizeScore} color="#81C784" />
            <AiMiniBar label="Cacat" value={liveDetection.defectScore} color="#CE93D8" />
          </View>
        </View>
      )}

      {/* ── Simulator mode toggle ── */}
      <View style={styles.simToggleBar}>
        <Text style={styles.simToggleLabel}>MODE DEMO:</Text>
        <TouchableOpacity
          style={[styles.simBtn, targetType === 'nanas' && styles.simBtnActive]}
          onPress={() => setTargetType('nanas')}
        >
          <Text style={[styles.simBtnText, targetType === 'nanas' && { color: '#00E676' }]}>🍍 Nanas</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.simBtn, targetType === 'other' && styles.simBtnActiveRed]}
          onPress={() => setTargetType('other')}
        >
          <Text style={[styles.simBtnText, targetType === 'other' && { color: '#FF3B30' }]}>🚫 Non-Nanas</Text>
        </TouchableOpacity>
      </View>

      {/* ── Tips panel ── */}
      {showTips && (
        <View style={styles.tipsPanel}>
          <Text style={styles.tipsTitle}>Tips Foto yang Baik</Text>
          {['Posisikan seluruh buah dalam kotak kuning', 'Jaga jarak HP ± 30 cm dari nanas', 'Hindari backlight (membelakangi cahaya)', 'Tahan HP stabil saat tombol dipencet'].map((t, i) => (
            <Text key={i} style={styles.tipsItem}>• {t}</Text>
          ))}
        </View>
      )}

      {/* ── Footer + Capture ── */}
      <View style={styles.camFooter}>
        <TouchableOpacity onPress={() => setShowTips(!showTips)} style={styles.tipsToggle}>
          <Ionicons name="bulb-outline" size={16} color={COLORS.primaryYellow} />
          <Text style={styles.tipsToggleText}>{showTips ? 'Sembunyikan Tips' : 'Tips Pemindaian'}</Text>
        </TouchableOpacity>
        <PrimaryButton
          title={
            (session?.targetAmount > 0 && session?.scanCount >= session?.targetAmount)
              ? '✅ Target Tercapai'
              : scanPhase === 'scanning' ? 'Memindai...'
              : scanPhase === 'processing' ? 'Menganalisis...'
              : '⚡ Pindai & Nilai Buah'
          }
          icon={isScanning ? undefined : 'scan-circle-outline'}
          onPress={handleCapture}
          loading={isScanning}
        />
        <Text style={styles.camVersion}>YOLOv11 • Native Inference Engine • SiGanas v1.0</Text>
      </View>
    </View>
  );
}

// ─── Sub-komponen mini bar untuk live stats ───────────────────────────────────
function AiMiniBar({ label, value, color }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 9, fontWeight: '700', marginBottom: 4 }}>{label}</Text>
      <View style={{ width: '90%', height: 4, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 2, overflow: 'hidden' }}>
        <View style={{ width: `${value}%`, height: '100%', backgroundColor: color, borderRadius: 2 }} />
      </View>
      <Text style={{ color, fontSize: 11, fontWeight: '900', marginTop: 3 }}>{value}%</Text>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bgLight },

  topGradient: {
    position: 'absolute', top: 0, left: 0, right: 0, height: 120,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },

  camHeader: {
    position: 'absolute', width: '100%', top: 0, zIndex: 10,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 16,
  },
  camIconBtn: { alignItems: 'center', minWidth: 50 },
  camTextBtn: { color: COLORS.white, fontSize: 9, fontWeight: 'bold', marginTop: 3 },
  camTextCenter: { color: COLORS.white, fontSize: 16, fontWeight: '800' },

  aiBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(10,92,54,0.9)', paddingHorizontal: 10, paddingVertical: 3,
    borderRadius: 10, marginTop: 4, gap: 5,
  },
  aiDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#00E676' },
  aiBadgeText: { color: '#00E676', fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },

  sessionBanner: {
    position: 'absolute', top: 115, alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.65)', paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 20, zIndex: 9, flexDirection: 'row', alignItems: 'center', gap: 10,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
  },
  sessionBannerText: { color: COLORS.white, fontSize: 13, fontWeight: 'bold' },
  scanCountBadge: {
    backgroundColor: COLORS.primaryYellow, paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  scanCountText: { color: COLORS.textDark, fontSize: 12, fontWeight: '900' },

  camGuideText: {
    position: 'absolute', top: '25%', width: '100%', textAlign: 'center',
    color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600',
    textShadowColor: 'rgba(0,0,0,0.9)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4,
  },

  // Focus frame
  camFocusFrame: {
    position: 'absolute', top: '28%', left: '10%', right: '10%', bottom: '33%',
    overflow: 'hidden',
  },
  camCorner: {
    position: 'absolute', width: 28, height: 28,
    borderColor: COLORS.primaryYellow, borderWidth: 3,
  },
  cornerTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0 },
  cornerTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0 },
  cornerBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0 },
  cornerBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0 },

  laserLine: {
    position: 'absolute', left: 0, right: 0, height: 2,
    backgroundColor: 'rgba(0, 255, 120, 0.7)',
    shadowColor: '#00FF78', shadowOpacity: 1, shadowRadius: 6, shadowOffset: { width: 0, height: 0 },
    top: '50%',
  },

  // Detection box
  detectionBox: {
    position: 'absolute', top: '8%', left: '5%', right: '5%', bottom: '8%',
    borderWidth: 1.5, borderColor: '#00E676', borderRadius: 4,
  },
  detectionTopLabel: {
    position: 'absolute', top: -24, left: -1.5,
    backgroundColor: '#00E676', paddingHorizontal: 10, paddingVertical: 4,
    flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 4,
  },
  detectionDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#000' },
  detectionLabelText: { color: '#000', fontSize: 11, fontWeight: '900' },
  detectionBottomBar: {
    position: 'absolute', bottom: -8, left: 0, right: 0,
    height: 4, backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: 2, overflow: 'hidden',
  },
  confBarFill: { height: '100%', backgroundColor: '#00E676', borderRadius: 2 },

  notDetectedOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: 'rgba(255,0,0,0.1)', borderRadius: 4,
    borderWidth: 1.5, borderColor: '#FF3B30',
  },
  notDetectedText: { color: '#FF3B30', fontWeight: '800', fontSize: 12 },

  // Processing overlay
  processingOverlay: {
    ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center', justifyContent: 'center', zIndex: 50,
  },
  processingCard: {
    backgroundColor: 'rgba(20,20,20,0.95)', borderRadius: 20, padding: 28,
    width: '80%', borderWidth: 1, borderColor: 'rgba(255,193,7,0.4)',
    shadowColor: COLORS.primaryYellow, shadowOpacity: 0.3, shadowRadius: 20,
  },
  processingTitle: {
    color: COLORS.primaryYellow, fontSize: 16, fontWeight: '800',
    marginBottom: 20, textAlign: 'center', letterSpacing: 0.5,
  },
  processingSteps: { gap: 10 },
  processingStepRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  processingStepText: { color: 'rgba(255,255,255,0.5)', fontSize: 13, fontWeight: '500' },
  processingStepActive: { color: COLORS.primaryYellow, fontWeight: '700' },
  stepDotEmpty: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)' },

  // Live AI stats
  aiStatsPanel: {
    position: 'absolute', bottom: 195, left: 16, right: 16,
    backgroundColor: 'rgba(0,0,0,0.7)', borderRadius: 14, padding: 12,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  aiStatsPanelTitle: {
    color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '800',
    letterSpacing: 1, marginBottom: 8, textAlign: 'center',
  },
  aiStatsRow: { flexDirection: 'row', justifyContent: 'space-between' },

  // Sim mode toggle
  simToggleBar: {
    position: 'absolute', top: 148, left: 16, right: 16,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 7,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', zIndex: 10,
  },
  simToggleLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 9, fontWeight: '700', marginRight: 2 },
  simBtn: {
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'transparent',
  },
  simBtnActive: { backgroundColor: 'rgba(0,230,118,0.12)', borderColor: '#00E676' },
  simBtnActiveRed: { backgroundColor: 'rgba(255,59,48,0.12)', borderColor: '#FF3B30' },
  simBtnText: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '700' },

  // Tips
  tipsPanel: {
    position: 'absolute', bottom: 175, left: 16, right: 16,
    backgroundColor: 'rgba(0,0,0,0.88)', padding: 16, borderRadius: 14, zIndex: 20,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
  },
  tipsTitle: { color: COLORS.primaryYellow, fontSize: 13, fontWeight: '800', marginBottom: 8 },
  tipsItem: { color: 'rgba(255,255,255,0.85)', fontSize: 12, marginBottom: 5, lineHeight: 17 },

  // Footer
  camFooter: {
    position: 'absolute', bottom: 0, width: '100%',
    backgroundColor: 'rgba(0,0,0,0.88)', padding: 18, paddingBottom: 32, alignItems: 'center',
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)',
  },
  tipsToggle: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 6 },
  tipsToggleText: { color: COLORS.primaryYellow, fontSize: 13, fontWeight: '700' },
  camVersion: { color: 'rgba(255,255,255,0.25)', fontSize: 9, fontWeight: '700', marginTop: 10, letterSpacing: 0.5 },
});
