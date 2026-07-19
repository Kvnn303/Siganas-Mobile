import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { PermissionsAndroid, Platform, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BluetoothManager } from '@vardrz/react-native-bluetooth-escpos-printer';

const PRINTER_STORAGE_KEY = '@siganas_saved_printer';

const PrinterContext = createContext(null);

export const usePrinter = () => {
  const ctx = useContext(PrinterContext);
  if (!ctx) throw new Error('usePrinter must be used within PrinterProvider');
  return ctx;
};

export const PrinterProvider = ({ children }) => {
  const [savedPrinter, setSavedPrinter]   = useState(null);   // { name, address }
  const [isConnected, setIsConnected]     = useState(false);
  const [isConnecting, setIsConnecting]   = useState(false);
  const [pairedDevices, setPairedDevices] = useState([]);
  const [scanLoading, setScanLoading]     = useState(false);

  // ─── Muat printer tersimpan dari storage ────────────────────────────────
  useEffect(() => {
    AsyncStorage.getItem(PRINTER_STORAGE_KEY)
      .then(raw => {
        if (raw) setSavedPrinter(JSON.parse(raw));
      })
      .catch(() => {});
  }, []);

  // ─── Request Bluetooth permissions (Android) ────────────────────────────
  const requestBluetoothPermissions = useCallback(async () => {
    if (Platform.OS !== 'android') return true;
    try {
      if (Platform.Version >= 31) {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);
        return Object.values(granted).every(
          v => v === PermissionsAndroid.RESULTS.GRANTED
        );
      } else {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      }
    } catch {
      return false;
    }
  }, []);

  // ─── Scan paired BT devices ─────────────────────────────────────────────
  const scanDevices = useCallback(async () => {
    const ok = await requestBluetoothPermissions();
    if (!ok) {
      Alert.alert('Izin Ditolak', 'Izin Bluetooth diperlukan untuk mencari printer.');
      return;
    }
    setScanLoading(true);
    try {
      // Enable Bluetooth jika belum
      await BluetoothManager.enableBluetooth();
      // Ambil daftar perangkat yang sudah di-pair di HP
      const rawPaired = await BluetoothManager.scanDevices();
      const parsed = JSON.parse(rawPaired);
      const devices = parsed?.paired ?? [];
      setPairedDevices(devices);
    } catch (e) {
      Alert.alert('Gagal Scan', 'Pastikan Bluetooth aktif dan printer sudah di-pair di pengaturan HP.');
      console.warn('[PrinterContext] scanDevices error:', e);
    } finally {
      setScanLoading(false);
    }
  }, [requestBluetoothPermissions]);

  // ─── Connect ke printer ─────────────────────────────────────────────────
  const connectPrinter = useCallback(async (device) => {
    setIsConnecting(true);
    try {
      await BluetoothManager.connect(device.address);
      const printerInfo = { name: device.name || device.address, address: device.address };
      setSavedPrinter(printerInfo);
      setIsConnected(true);
      await AsyncStorage.setItem(PRINTER_STORAGE_KEY, JSON.stringify(printerInfo));
      return true;
    } catch (e) {
      setIsConnected(false);
      Alert.alert('Gagal Konek', `Tidak bisa terhubung ke ${device.name || device.address}.\nPastikan printer menyala dan dalam jangkauan.`);
      console.warn('[PrinterContext] connectPrinter error:', e);
      return false;
    } finally {
      setIsConnecting(false);
    }
  }, []);

  // ─── Re-connect ke printer tersimpan ────────────────────────────────────
  const reconnectSaved = useCallback(async () => {
    if (!savedPrinter) return false;
    setIsConnecting(true);
    try {
      await BluetoothManager.connect(savedPrinter.address);
      setIsConnected(true);
      return true;
    } catch {
      setIsConnected(false);
      return false;
    } finally {
      setIsConnecting(false);
    }
  }, [savedPrinter]);

  // ─── Hapus/ganti printer tersimpan ──────────────────────────────────────
  const forgetPrinter = useCallback(async () => {
    setSavedPrinter(null);
    setIsConnected(false);
    await AsyncStorage.removeItem(PRINTER_STORAGE_KEY);
  }, []);

  return (
    <PrinterContext.Provider value={{
      savedPrinter,
      isConnected,
      isConnecting,
      pairedDevices,
      scanLoading,
      scanDevices,
      connectPrinter,
      reconnectSaved,
      forgetPrinter,
    }}>
      {children}
    </PrinterContext.Provider>
  );
};
