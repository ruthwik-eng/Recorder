import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { AudioModule, useAudioPlayer } from 'expo-audio';
import { supabase } from './supabase';
import { useTheme } from './ThemeContext';

export default function MonitorScreen() {
  const { theme: t } = useTheme();

  const [isRecording, setIsRecording] = useState(false);
  const [currentAudioUrl, setCurrentAudioUrl] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Connecting…');
  const [playbackState, setPlaybackState] = useState('STOPPED');

  // Track whether a NEW url arrived via realtime (not initial load)
  const isRealtimeUpdate = React.useRef(false);

  const player = useAudioPlayer(currentAudioUrl);

  // ── Mount: audio mode + subscription ────────────────────────
  useEffect(() => {
    AudioModule?.setAudioModeAsync?.({
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
      shouldDuckAndroid: false,
    }).catch(console.error);

    fetchInitialState();

    const channel = supabase
      .channel('monitor_device_channel')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'remote_controls', filter: 'id=eq.1' },
        (payload) => {
          const r = payload.new;
          setIsRecording(r.is_recording);
          if (r.audio_url && r.audio_url !== currentAudioUrl) {
            // Mark this as a realtime-triggered update so we auto-play
            isRealtimeUpdate.current = true;
            setCurrentAudioUrl(r.audio_url);
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setStatusMessage('Connected · Echo Relay active');
      });

    return () => supabase.removeChannel(channel);
  }, []);

  // Only auto-play when a NEW url arrives via realtime, not on initial load
  useEffect(() => {
    if (currentAudioUrl && isRealtimeUpdate.current) {
      isRealtimeUpdate.current = false;
      handlePlayAudio();
    }
  }, [currentAudioUrl]);

  // ── Fetch initial state ──────────────────────────────────────
  const fetchInitialState = async () => {
    try {
      const { data, error } = await supabase
        .from('remote_controls')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (error) { setStatusMessage('Connecting to Supabase…'); return; }
      if (data) {
        setIsRecording(data.is_recording);
        // Load the URL but do NOT auto-play (isRealtimeUpdate stays false)
        if (data.audio_url) setCurrentAudioUrl(data.audio_url);
        setStatusMessage('Connected · Echo Relay active');
      }
    } catch (err) {
      console.error(err);
    }
  };

  // ── Toggle remote recording ──────────────────────────────────
  const toggleRecordingState = async () => {
    const next = !isRecording;
    setIsSyncing(true);
    try {
      const { error } = await supabase
        .from('remote_controls')
        .update({ is_recording: next })
        .eq('id', 1);

      if (error) {
        if (error.code === '42501') {
          Alert.alert(
            'RLS Blocked (42501)',
            'Run: ALTER TABLE public.remote_controls DISABLE ROW LEVEL SECURITY; in Supabase SQL Editor.'
          );
        } else {
          Alert.alert('Control Error', error.message);
        }
      } else {
        setIsRecording(next);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSyncing(false);
    }
  };

  // ── Playback ─────────────────────────────────────────────────
  const handlePlayAudio = async () => {
    try {
      if (!currentAudioUrl) return;
      setStatusMessage('Streaming audio…');
      player.replace({ uri: currentAudioUrl });
      player.play();
      setPlaybackState('PLAYING');
    } catch { setStatusMessage('Playback failed'); }
  };

  const handlePauseAudio = () => {
    try { player.pause(); setPlaybackState('PAUSED'); setStatusMessage('Paused'); } catch {}
  };

  const handleStopAudio = () => {
    try {
      player.pause();
      if (player.seekTo) player.seekTo(0);
      setPlaybackState('STOPPED');
      setStatusMessage('Stopped');
    } catch {}
  };

  // ── Render ───────────────────────────────────────────────────
  return (
    <View style={[styles.container, { backgroundColor: t.bg }]}>
      <Text style={[styles.roleLabel, { color: t.textDim }]}>COMMAND TERMINAL A</Text>

      {/* ── Listen button ──────────────────────────────────────── */}
      <TouchableOpacity
        style={[
          styles.listenButton,
          {
            backgroundColor: isRecording ? t.dangerGlass : t.glass,
            borderColor:     isRecording ? t.dangerBorder : t.glassBorder,
            shadowColor:     isRecording ? t.danger : t.accent,
          },
        ]}
        onPress={toggleRecordingState}
        disabled={isSyncing}
        activeOpacity={0.85}
      >
        {isSyncing ? (
          <ActivityIndicator size="small" color={t.text} />
        ) : (
          <>
            <View
              style={[
                styles.buttonGlow,
                {
                  backgroundColor: isRecording
                    ? t.dangerGlow
                    : 'rgba(59,130,246,0.06)',
                },
              ]}
            />
            {/* Waveform bars */}
            <View style={styles.waveWrapper}>
              {[8, 20, 14, 24, 12, 20, 8].map((h, i) => (
                <View
                  key={i}
                  style={[
                    styles.waveBar,
                    {
                      height: h,
                      backgroundColor: isRecording ? t.danger : t.accentGlow,
                    },
                  ]}
                />
              ))}
            </View>
            <Text style={[styles.listenLabel, { color: t.text }]}>
              {isRecording ? 'Stop Listening' : 'Listen Now'}
            </Text>
          </>
        )}
      </TouchableOpacity>

      {/* ── Status row ─────────────────────────────────────────── */}
      <View style={styles.statusRow}>
        <View
          style={[
            styles.statusDot,
            {
              backgroundColor: isRecording ? t.danger : t.textMuted,
              shadowColor:     isRecording ? t.danger : 'transparent',
            },
          ]}
        />
        <Text style={[styles.statusText, { color: t.textDim }]}>
          {isRecording ? 'Transmitter recording' : statusMessage}
        </Text>
      </View>

      {/* ── Audio player card ───────────────────────────────────── */}
      {currentAudioUrl && (
        <View
          style={[
            styles.playerCard,
            { backgroundColor: t.glass, borderColor: t.glassBorder },
          ]}
        >
          {/* Header row */}
          <View style={styles.playerHeader}>
            <View style={[styles.playerDot, { backgroundColor: t.accentGlow }]} />
            <Text style={[styles.playerTitle, { color: t.text }]}>Audio Received</Text>
            <Text style={[styles.playerState, { color: t.textDim }]}>{playbackState}</Text>
          </View>

          {/* URL */}
          <Text style={[styles.playerUrl, { color: t.textMuted }]} numberOfLines={1}>
            {currentAudioUrl}
          </Text>

          {/* Controls */}
          <View style={styles.controlsRow}>
            {playbackState === 'PLAYING' ? (
              <TouchableOpacity
                style={[styles.ctrlBtn, { backgroundColor: t.yellow, borderColor: t.yellowBorder }]}
                onPress={handlePauseAudio}
              >
                <Text style={[styles.ctrlText, { color: t.text }]}>⏸</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.ctrlBtn, { backgroundColor: t.accentGlassBg, borderColor: t.accentGlassBorder }]}
                onPress={handlePlayAudio}
              >
                <Text style={[styles.ctrlText, { color: t.text }]}>▶</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.ctrlBtn, { backgroundColor: t.dangerGlass, borderColor: t.dangerBorder }]}
              onPress={handleStopAudio}
            >
              <Text style={[styles.ctrlText, { color: t.text }]}>⏹</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.ctrlBtn, { backgroundColor: t.glass, borderColor: t.glassBorder }]}
              onPress={handlePlayAudio}
            >
              <Text style={[styles.ctrlText, { color: t.text }]}>↩</Text>
            </TouchableOpacity>
          </View>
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
    fontSize: 10, fontWeight: '700', letterSpacing: 2,
  },

  // Listen button
  listenButton: {
    width: 160, height: 160, borderRadius: 80,
    borderWidth: 0.5,
    alignItems: 'center', justifyContent: 'center',
    shadowOpacity: 0.25, shadowRadius: 36, elevation: 8,
  },
  buttonGlow: {
    position: 'absolute',
    width: 200, height: 200, borderRadius: 100,
  },
  waveWrapper: {
    flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 12,
  },
  waveBar: { width: 3.5, borderRadius: 2 },
  listenLabel: { fontSize: 13, fontWeight: '600', letterSpacing: 0.5 },

  // Status row
  statusRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 28,
  },
  statusDot: {
    width: 7, height: 7, borderRadius: 3.5,
    shadowOpacity: 0.8, shadowRadius: 6, elevation: 3,
  },
  statusText: { fontSize: 13, letterSpacing: 0.4 },

  // Player card
  playerCard: {
    position: 'absolute',
    bottom: 20, left: 20, right: 20,
    borderRadius: 24, borderWidth: 0.5,
    padding: 18,
    shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 20, elevation: 10,
  },
  playerHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6,
  },
  playerDot: { width: 6, height: 6, borderRadius: 3 },
  playerTitle: { fontSize: 13, fontWeight: '600', flex: 1 },
  playerState: { fontSize: 11, fontWeight: '600', letterSpacing: 0.8 },
  playerUrl: { fontSize: 10, marginBottom: 14 },

  // Controls
  controlsRow: { flexDirection: 'row', gap: 10 },
  ctrlBtn: {
    paddingVertical: 10, paddingHorizontal: 18,
    borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    borderWidth: 0.5,
  },
  ctrlText: { fontSize: 15 },
});
