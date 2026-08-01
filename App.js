import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import CameraScreen from './CameraScreen';
import MonitorScreen from './MonitorScreen';

export default function App() {
  // Navigation Role Selection: 'MONITOR' (Device A) | 'CAMERA' (Device B)
  const [activeRole, setActiveRole] = useState('MONITOR');

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

        {/* Navigation App Bar */}
        <View style={styles.headerContainer}>
          <Text style={styles.appTitle}>📡 OMNIPULSE TRANSCEIVER</Text>
          <Text style={styles.appSubtitle}>
            Real-time Telemetry & Audio Stream Relay
          </Text>
        </View>

        {/* Role Selection Tabs */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[
              styles.tabButton,
              activeRole === 'MONITOR' && styles.tabButtonActive,
            ]}
            onPress={() => setActiveRole('MONITOR')}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.tabText,
                activeRole === 'MONITOR' && styles.tabTextActive,
              ]}
            >
              COMMAND TERMINAL (A)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabButton,
              activeRole === 'CAMERA' && styles.tabButtonActive,
            ]}
            onPress={() => setActiveRole('CAMERA')}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.tabText,
                activeRole === 'CAMERA' && styles.tabTextActive,
              ]}
            >
              TRANSMITTER NODE (B)
            </Text>
          </TouchableOpacity>
        </View>

        {/* Screen Body View */}
        <View style={styles.screenContainer}>
          {activeRole === 'MONITOR' ? <MonitorScreen /> : <CameraScreen />}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  headerContainer: {
    paddingTop: 16,
    paddingBottom: 12,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  appTitle: {
    color: '#38bdf8',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  appSubtitle: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 2,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    margin: 16,
    borderRadius: 12,
    padding: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabButtonActive: {
    backgroundColor: '#2563eb',
  },
  tabText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  tabTextActive: {
    color: '#ffffff',
  },
  screenContainer: {
    flex: 1,
  },
});
