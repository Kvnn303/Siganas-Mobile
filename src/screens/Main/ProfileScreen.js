import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, BackHandler, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/Theme';
import { TopBar, Card, SectionHeader, OutlineButton } from '../../components/SharedComponents';
import { useSession } from '../../store/SessionContext';

export default function ProfileScreen({ navigation }) {
  const { currentUser, logout } = useSession();
  const [pushNotif, setPushNotif] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  
  const handleLogout = () => {
    Alert.alert("Keluar Akun", "Apakah Anda yakin ingin keluar?", [
      { text: "Batal", style: "cancel" },
      { text: "Keluar", style: "destructive", onPress: () => { logout(); navigation.replace("Login"); } },
    ]);
  };

  const handleExitApp = () => {
    Alert.alert("Keluar Aplikasi", "Apakah Anda yakin ingin menutup aplikasi SiGanas?", [
      { text: "Batal", style: "cancel" },
      { text: "Tutup Aplikasi", style: "destructive", onPress: () => BackHandler.exitApp() },
    ]);
  };

  const MenuItem = ({ icon, label, onPress, isLast, color = COLORS.primaryGreen, rightElement }) => (
    <TouchableOpacity
      style={[styles.menuRow, !isLast && styles.menuRowBorder]}
      onPress={onPress}
      disabled={!onPress}
    >
      <View style={[styles.iconContainer, { backgroundColor: color + '15' }]}>
         <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.menuLabel}>{label}</Text>
      {rightElement ? rightElement : <Ionicons name="chevron-forward" size={18} color={COLORS.textGray} />}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <TopBar onMenuPress={() => {}} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        
        <View style={styles.headerProfileContainer}>
          <View style={styles.profileAvatarContainer}>
            <View style={styles.profileAvatar}>
              <Text style={styles.profileAvatarText}>{(currentUser?.username || 'U').substring(0, 2).toUpperCase()}</Text>
            </View>
            <TouchableOpacity style={styles.editAvatarBtn} onPress={() => Alert.alert("Edit", "Fitur ubah foto akan segera tersedia")}>
              <Ionicons name="camera" size={14} color={COLORS.white} />
            </TouchableOpacity>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{currentUser?.username || 'Pengguna'}</Text>
            <Text style={styles.profileRole}>Petani - Koperasi Tani Subang Makmur</Text>
            <View style={styles.badgeContainer}>
              <Ionicons name="star" size={12} color={COLORS.primaryYellow} />
              <Text style={styles.badgeText}>Anggota Koperasi</Text>
            </View>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={styles.statIconWrapper}>
              <Ionicons name="leaf-outline" size={18} color={COLORS.primaryGreen} />
            </View>
            <View>
              <Text style={styles.statLabel}>PANEN BULAN INI</Text>
              <Text style={styles.statValue}>1.240 <Text style={styles.statUnit}>buah</Text></Text>
            </View>
          </View>
          <View style={styles.statCard}>
            <View style={[styles.statIconWrapper, { backgroundColor: COLORS.primaryYellow + '20' }]}>
              <Ionicons name="wallet-outline" size={18} color={COLORS.textDark} />
            </View>
            <View>
              <Text style={styles.statLabel}>PENDAPATAN</Text>
              <Text style={styles.statValue}>Rp 4,3jt</Text>
            </View>
          </View>
        </View>

        <SectionHeader title="PENGATURAN UMUM" />
        <Card style={styles.settingsCard}>
          <MenuItem 
            icon="person-outline" 
            label="Informasi Pribadi" 
            onPress={() => Alert.alert("Informasi Pribadi", "Detail profil Anda akan segera tersedia.")}
            color="#3498db"
          />
          <MenuItem 
            icon="business-outline" 
            label="Data Koperasi & Lahan" 
            onPress={() => Alert.alert("Lahan", "Informasi lahan Anda akan segera tersedia.")}
            color="#9b59b6"
          />
          <MenuItem 
            icon="notifications-outline" 
            label="Notifikasi Push" 
            color="#f39c12"
            rightElement={
              <Switch 
                value={pushNotif} 
                onValueChange={setPushNotif}
                trackColor={{ false: "#d1d5db", true: COLORS.primaryGreen }}
                thumbColor={"#fff"}
              />
            }
          />
          <MenuItem 
            icon="moon-outline" 
            label="Mode Gelap" 
            color="#34495e"
            isLast={true}
            rightElement={
              <Switch 
                value={darkMode} 
                onValueChange={setDarkMode}
                trackColor={{ false: "#d1d5db", true: COLORS.primaryGreen }}
                thumbColor={"#fff"}
              />
            }
          />
        </Card>

        <SectionHeader title="KEAMANAN & BANTUAN" />
        <Card style={styles.settingsCard}>
          <MenuItem 
            icon="lock-closed-outline" 
            label="Ubah Kata Sandi" 
            onPress={() => Alert.alert("Ubah Sandi", "Form ubah sandi akan segera tersedia.")}
            color="#e74c3c"
          />
          <MenuItem 
            icon="language-outline" 
            label="Bahasa (Language)" 
            onPress={() => Alert.alert("Bahasa", "Pilih bahasa (saat ini hanya ID).")}
            color="#1abc9c"
          />
          <MenuItem 
            icon="help-buoy-outline" 
            label="Pusat Bantuan & FAQ" 
            onPress={() => Alert.alert("Bantuan", "Pusat bantuan pengguna SiGanas.")}
            color="#2980b9"
          />
          <MenuItem 
            icon="document-text-outline" 
            label="Syarat & Ketentuan" 
            onPress={() => Alert.alert("S&K", "Syarat dan ketentuan layanan SiGanas.")}
            color="#7f8c8d"
            isLast={true}
          />
        </Card>

        <View style={styles.actionContainer}>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={20} color={COLORS.gradeD} />
            <Text style={styles.logoutText}>Keluar Akun</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.exitBtn} onPress={handleExitApp}>
            <Ionicons name="close-circle-outline" size={20} color={COLORS.textGray} />
            <Text style={styles.exitText}>Tutup Aplikasi</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.versionText}>SiGanas v1.0.0 (Build 12)</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bgLight },
  headerProfileContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    padding: 20,
    borderRadius: 16,
    marginBottom: 20,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  profileAvatarContainer: {
    marginRight: 16,
    position: 'relative'
  },
  profileAvatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.primaryGreen,
    justifyContent: "center",
    alignItems: "center",
  },
  profileAvatarText: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.white
  },
  editAvatarBtn: {
    position: 'absolute',
    bottom: -2,
    right: -4,
    backgroundColor: COLORS.gradeC,
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.white
  },
  profileInfo: {
    flex: 1
  },
  profileName: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.textDark,
    marginBottom: 2
  },
  profileRole: {
    fontSize: 13,
    color: COLORS.textGray,
    marginBottom: 8
  },
  badgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryYellow + '30',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textDark,
    marginLeft: 4
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 25
  },
  statCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    padding: 16,
    borderRadius: 14,
    marginHorizontal: 4,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  statIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primaryGreen + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10
  },
  statLabel: {
    fontSize: 9,
    color: COLORS.textGray,
    fontWeight: "800",
    marginBottom: 2
  },
  statValue: {
    fontSize: 18,
    fontWeight: "900",
    color: COLORS.textDark
  },
  statUnit: {
    fontSize: 11,
    color: COLORS.textGray,
    fontWeight: 'normal'
  },
  settingsCard: {
    padding: 0,
    overflow: 'hidden',
    marginBottom: 20
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: COLORS.white
  },
  menuRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bgLight
  },
  iconContainer: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14
  },
  menuLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.textDark
  },
  actionContainer: {
    marginTop: 10,
    marginBottom: 25
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.gradeD + '50',
    marginBottom: 12
  },
  logoutText: {
    color: COLORS.gradeD,
    fontWeight: '700',
    fontSize: 15,
    marginLeft: 8
  },
  exitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
  },
  exitText: {
    color: COLORS.textGray,
    fontWeight: '600',
    fontSize: 14,
    marginLeft: 8
  },
  versionText: {
    textAlign: "center",
    color: COLORS.textGray,
    fontSize: 12,
    fontWeight: "600"
  }
});
