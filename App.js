import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from './ThemeContext';
import CameraScreen from './CameraScreen';
import MonitorScreen from './MonitorScreen';

// ─────────────────────────────────────────────────────────────────────────────
// Inner app — has access to theme context
// ─────────────────────────────────────────────────────────────────────────────
function AppInner() {
  const { theme, isDark, toggleTheme } = useTheme();
  const t = theme;
  const [activeRole, setActiveRole] = useState('MONITOR');

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: t.bg }]}>
      <StatusBar barStyle={t.statusBar} backgroundColor={t.bg} />

      {/* ── Header ──────────────────────────────────────────────── */}
      <View style={styles.header}>
        {/* Waveform glyph */}
        <View style={styles.waveGlyph}>
          {[12, 20, 14, 22, 10].map((h, i) => (
            <View
              key={i}
              style={[styles.waveBar, { height: h, backgroundColor: t.accentGlow }]}
            />
          ))}
        </View>

        {/* Title */}
        <View style={styles.titleBlock}>
          <Text style={[styles.appTitle, { color: t.text }]}>Echo Relay</Text>
          <Text style={[styles.appSubtitle, { color: t.textDim }]}>
            Silent · Secure · Always Listening
          </Text>
        </View>

        {/* Theme toggle */}
        <TouchableOpacity
          onPress={toggleTheme}
          style={[
            styles.themeToggle,
            {
              backgroundColor: t.glass,
              borderColor: t.glassBorder,
            },
          ]}
          activeOpacity={0.75}
        >
          <Text style={styles.themeIcon}>{isDark ? '☀️' : '🌙'}</Text>
        </TouchableOpacity>
      </View>

      {/* ── Screen Body ─────────────────────────────────────────── */}
      <View style={styles.screenContainer}>
        {activeRole === 'MONITOR' ? <MonitorScreen /> : <CameraScreen />}
      </View>

      {/* ── Glass Segmented Control ──────────────────────────────── */}
      <View style={styles.segmentWrapper}>
        <View
          style={[
            styles.segmentContainer,
            { backgroundColor: t.glass, borderColor: t.glassBorder },
          ]}
        >
          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeRole === 'MONITOR' && { backgroundColor: t.segmentActive },
            ]}
            onPress={() => setActiveRole('MONITOR')}
            activeOpacity={0.75}
          >
            <Text
              style={[
                styles.segmentText,
                { color: activeRole === 'MONITOR' ? t.segmentTextActive : t.segmentText },
              ]}
            >
              Terminal A
            </Text>
            <Text
              style={[
                styles.segmentSub,
                { color: activeRole === 'MONITOR' ? t.segmentSubActive : t.segmentSub },
              ]}
            >
              Command
            </Text>
          </TouchableOpacity>

          <View style={[styles.segmentDivider, { backgroundColor: t.divider }]} />

          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeRole === 'CAMERA' && { backgroundColor: t.segmentActive },
            ]}
            onPress={() => setActiveRole('CAMERA')}
            activeOpacity={0.75}
          >
            <Text
              style={[
                styles.segmentText,
                { color: activeRole === 'CAMERA' ? t.segmentTextActive : t.segmentText },
              ]}
            >
              Node B
            </Text>
            <Text
              style={[
                styles.segmentSub,
                { color: activeRole === 'CAMERA' ? t.segmentSubActive : t.segmentSub },
              ]}
            >
              Transmitter
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Root — wraps with ThemeProvider
// ─────────────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppInner />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 12,
  },
  waveGlyph: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  waveBar: {
    width: 3.5,
    borderRadius: 2,
  },
  titleBlock: {
    flex: 1,
  },
  appTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  appSubtitle: {
    fontSize: 11,
    letterSpacing: 0.5,
    marginTop: 1,
  },
  themeToggle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 0.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeIcon: {
    fontSize: 16,
  },

  // Content
  screenContainer: {
    flex: 1,
  },

  // Segmented control
  segmentWrapper: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    paddingTop: 8,
  },
  segmentContainer: {
    flexDirection: 'row',
    borderRadius: 20,
    borderWidth: 0.5,
    overflow: 'hidden',
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 20,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  segmentSub: {
    fontSize: 10,
    marginTop: 2,
    letterSpacing: 0.5,
  },
  segmentDivider: {
    width: 0.5,
    marginVertical: 10,
  },
});
