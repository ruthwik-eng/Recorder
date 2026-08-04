import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Animated,
} from 'react-native';
import { AudioModule, useAudioRecorder, RecordingPreset } from 'expo-audio';
import { useKeepAwake } from 'expo-keep-awake';
import { supabase } from './supabase';
import { useTheme } from './ThemeContext';

export default function CameraScreen() {
  useKeepAwake();

  const { theme: t } = useTheme();

  const [isMonitorEnabled, setIsMonitorEnabled] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Node offline');
  const [lastUploadedUrl, setLastUploadedUrl] = useState(null);

  const isRecordingRef = useRef(false);

  const recordingOptions =
    RecordingPreset?.HIGH_QUALITY ?? {
      extension: '.m4a',
      sampleRate: 44100,
      numberOfChannels: 2,
      bitRate: 128000,
    };

  const audioRecorder = useAudioRecorder(recordingOptions);

  // ── Pulse animation ──────────────────────────────────────────
  const pulseScale   = useRef(new Animated.Value(1)).current;
  const pulseOpacity = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    let anim;
    if (isRecording) {
      anim = Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(pulseScale,   { toValue: 1.38, duration: 850, useNativeDriver: true }),
            Animated.timing(pulseScale,   { toValue: 1.0,  duration: 850, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(pulseOpacity, { toValue: 0,   duration: 850, useNativeDriver: true }),
            Animated.timing(pulseOpacity, { toValue: 0.6, duration: 850, useNativeDriver: true }),
          ]),
        ])
      );
      anim.start();
    } else {
      pulseScale.setValue(1);
      pulseOpacity.setValue(0.6);
    }
    return () => anim?.stop();
  }, [isRecording]);

  // ── Background audio mode on mount ───────────────────────────
  useEffect(() => {
    AudioModule?.setAudioModeAsync?.({
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
      shouldDuckAndroid: false,
    }).catch((e) => console.log('Audio mode:', e));
  }, []);

  // ── Enable transmitter ───────────────────────────────────────
  const handleEnableMonitorMode = async () => {
    try {
      setStatusMessage('Requesting permissions…');

      await AudioModule?.setAudioModeAsync?.({
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        shouldDuckAndroid: false,
      });

      const response = await AudioModule.requestRecordingPermissionsAsync();
      if (!response.granted) {
        Alert.alert('Permission Denied', 'Microphone access is required for Transmitter Node.');
        setStatusMessage('Permission denied');
        return;
      }

      setIsMonitorEnabled(true);
      setStatusMessage('Awaiting remote trigger…');

      const { data } = await supabase
        .from('remote_controls')
        .select('is_recording')
        .eq('id', 1)
        .maybeSingle();

      if (data?.is_recording) await startRecordingProcess();
    } catch (error) {
      Alert.alert('Initialization Error', error.message);
      setStatusMessage('Initialization failed');
    }
  };

  // ── Realtime subscription ────────────────────────────────────
  useEffect(() => {
    if (!isMonitorEnabled) return;

    const channel = supabase
      .channel('camera_device_channel')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'remote_controls', filter: 'id=eq.1' },
        async (payload) => {
          if (payload.new.is_recording) await startRecordingProcess();
          else await stopAndUploadRecordingProcess();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setStatusMessage('Connected · Awaiting trigger');
      });

    return () => supabase.removeChannel(channel);
  }, [isMonitorEnabled]);

  // ── Recording helpers ────────────────────────────────────────
  const startRecordingProcess = async () => {
    try {
      if (isRecordingRef.current) return;
      setStatusMessage('Recording…');
      setIsRecording(true);
      isRecordingRef.current = true;
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
    } catch (err) {
      setIsRecording(false);
      isRecordingRef.current = false;
      setStatusMessage('Failed to start recording');
    }
  };

  const stopAndUploadRecordingProcess = async () => {
    try {
      if (!isRecordingRef.current) return;
      setStatusMessage('Uploading…');
      setIsRecording(false);
      isRecordingRef.current = false;
      setIsUploading(true);

      await audioRecorder.stop();
      const localUri = audioRecorder.uri;
      if (!localUri) throw new Error('No audio URI generated.');

      const fileName = `audio_${Date.now()}.m4a`;
      const filePath = `recordings/${fileName}`;
      const formData = new FormData();
      formData.append('file', { uri: localUri, name: fileName, type: 'audio/m4a' });

      const { error: uploadError } = await supabase.storage
        .from('audio_records')
        .upload(filePath, formData, { contentType: 'audio/m4a', upsert: true });

      if (uploadError) {
        Alert.alert('Upload Error', uploadError.message);
        throw uploadError;
      }

      const { data: publicUrlData } = supabase.storage
        .from('audio_records')
        .getPublicUrl(filePath);

      const publicUrl = publicUrlData.publicUrl;
      setLastUploadedUrl(publicUrl);

      const { error: dbError } = await supabase
        .from('remote_controls')
        .update({ audio_url: publicUrl, is_recording: false })
        .eq('id', 1);

      if (dbError) throw dbError;
      setStatusMessage('Uploaded · Ready on Terminal A');
    } catch (err) {
      setStatusMessage(`Upload failed: ${err.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────
  return (
    <View style={[styles.container, { backgroundColor: t.bg }]}>
      <Text style={[styles.roleLabel, { color: t.textDim }]}>TRANSMITTER NODE B</Text>

      {/* Central action area */}
      <View style={styles.centerArea}>
        {!isMonitorEnabled ? (
          /* ── Initialize button ─────────────────────────── */
          <TouchableOpacity
            style={styles.initButton}
            onPress={handleEnableMonitorMode}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.initGlowRing,
                { backgroundColor: t.accentGlassBg, borderColor: t.accentGlassBorder },
              ]}
            />
            <View style={styles.micIconWrapper}>
              {[8, 16, 12, 16, 8].map((h, i) => (
                <View key={i} style={[styles.micBar, { height: h, backgroundColor: t.accentGlow }]} />
              ))}
            </View>
            <Text style={[styles.initLabel, { color: t.text }]}>Initialize Node</Text>
            <Text style={[styles.initSub,   { color: t.textDim }]}>Tap to authorize mic</Text>
          </TouchableOpacity>
        ) : (
          /* ── Active node ───────────────────────────────── */
          <View style={styles.activeNodeCard}>
            {isRecording && (
              <Animated.View
                style={[
                  styles.pulseRing,
                  {
                    borderColor: t.danger,
                    backgroundColor: t.dangerGlow,
                    transform: [{ scale: pulseScale }],
                    opacity: pulseOpacity,
                  },
                ]}
              />
            )}

            <View
              style={[
                styles.nodeCircle,
                {
                  backgroundColor: isRecording ? t.dangerGlass : t.glass,
                  borderColor:     isRecording ? t.dangerBorder : t.glassBorder,
                  shadowColor:     isRecording ? t.danger : t.accent,
                },
              ]}
            >
              {isUploading ? (
                <ActivityIndicator size="small" color={t.accentGlow} />
              ) : (
                <View style={styles.micIconWrapper}>
                  {[6, 14, 10, 14, 6].map((h, i) => (
                    <View
                      key={i}
                      style={[
                        styles.micBar,
                        { height: h, backgroundColor: isRecording ? '#fff' : t.accentGlow },
                      ]}
                    />
                  ))}
                </View>
              )}
            </View>

            <Text style={[styles.nodeStateLabel, { color: isRecording ? t.danger : t.textDim }]}>
              {isUploading ? 'Uploading' : isRecording ? 'Recording' : 'Standby'}
            </Text>
          </View>
        )}
      </View>

      {/* Status */}
      <Text style={[styles.statusLine, { color: t.textDim }]}>{statusMessage}</Text>

      {/* Last upload badge */}
      {lastUploadedUrl && !isRecording && (
        <View style={[styles.uploadBadge, { backgroundColor: t.glass, borderColor: t.glassBorder }]}>
          <View style={[styles.uploadDot, { backgroundColor: t.green }]} />
          <Text style={[styles.uploadText, { color: t.textDim }]} numberOfLines={1}>
            {lastUploadedUrl}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  roleLabel: {
    position: 'absolute',
    top: 20,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
  },
  centerArea: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Init
  initButton: { alignItems: 'center', justifyContent: 'center' },
  initGlowRing: {
    position: 'absolute',
    width: 160, height: 160, borderRadius: 80,
    borderWidth: 0.5,
  },
  initLabel: { fontSize: 18, fontWeight: '600', marginTop: 20, letterSpacing: 0.3 },
  initSub:   { fontSize: 12, marginTop: 4, letterSpacing: 0.4 },

  // Active
  activeNodeCard: { alignItems: 'center', justifyContent: 'center' },
  pulseRing: {
    position: 'absolute',
    width: 160, height: 160, borderRadius: 80,
    borderWidth: 1.5,
  },
  nodeCircle: {
    width: 110, height: 110, borderRadius: 55,
    borderWidth: 0.5,
    alignItems: 'center', justifyContent: 'center',
    shadowOpacity: 0.2, shadowRadius: 24, elevation: 6,
  },
  nodeStateLabel: {
    marginTop: 22,
    fontSize: 14, fontWeight: '500', letterSpacing: 0.5,
  },

  // Mic glyph
  micIconWrapper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  micBar: { width: 3.5, borderRadius: 2 },

  // Status
  statusLine: {
    marginTop: 40,
    fontSize: 13, letterSpacing: 0.4, textAlign: 'center',
  },

  // Upload badge
  uploadBadge: {
    flexDirection: 'row', alignItems: 'center',
    marginTop: 20, borderRadius: 12, borderWidth: 0.5,
    paddingHorizontal: 14, paddingVertical: 8,
    maxWidth: '100%', gap: 8,
  },
  uploadDot: { width: 6, height: 6, borderRadius: 3, flexShrink: 0 },
  uploadText: { fontSize: 11, flex: 1 },
});
