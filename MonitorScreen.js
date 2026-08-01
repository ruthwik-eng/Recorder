import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useAudioPlayer } from 'expo-audio';
import { supabase } from './supabase';

export default function MonitorScreen() {
  const [isRecording, setIsRecording] = useState(false);
  const [currentAudioUrl, setCurrentAudioUrl] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Connecting to Supabase...');

  // Initialize expo-audio useAudioPlayer hook
  const player = useAudioPlayer(currentAudioUrl);

  // Fetch initial database state and set up Realtime subscription
  useEffect(() => {
    fetchInitialState();

    console.log('Subscribing to remote_controls Monitor channel...');
    const channel = supabase
      .channel('monitor_device_channel')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'remote_controls',
          filter: 'id=eq.1',
        },
        (payload) => {
          console.log('Monitor Realtime Payload received:', payload);
          const newRecord = payload.new;
          setIsRecording(newRecord.is_recording);

          if (newRecord.audio_url && newRecord.audio_url !== currentAudioUrl) {
            console.log('New audio URL detected:', newRecord.audio_url);
            setCurrentAudioUrl(newRecord.audio_url);
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setStatusMessage('Connected to Remote OmniPulse Transceiver');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Play audio automatically whenever currentAudioUrl updates
  useEffect(() => {
    if (currentAudioUrl) {
      playAudioStream(currentAudioUrl);
    }
  }, [currentAudioUrl]);

  // Fetch initial row data or insert if missing
  const fetchInitialState = async () => {
    try {
      const { data, error } = await supabase
        .from('remote_controls')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (error) {
        console.error('Error fetching initial remote_controls state:', error);
        setStatusMessage('Connecting to Supabase database...');
        return;
      }

      if (data) {
        setIsRecording(data.is_recording);
        if (data.audio_url) {
          setCurrentAudioUrl(data.audio_url);
        }
      }
    } catch (err) {
      console.error('Failed to fetch initial state:', err);
    }
  };

  // Toggle remote recording state in Supabase DB using update with fallback
  const toggleRecordingState = async () => {
    const nextState = !isRecording;
    setIsSyncing(true);
    try {
      console.log(`Setting remote is_recording to: ${nextState}`);
      const { error: updateError, count } = await supabase
        .from('remote_controls')
        .update({ is_recording: nextState })
        .eq('id', 1);

      if (updateError) {
        console.error('Database update failed:', updateError);
        if (updateError.code === '42501') {
          Alert.alert(
            'Supabase RLS Error (42501)',
            'Row Level Security is blocking updates. Run `ALTER TABLE public.remote_controls DISABLE ROW LEVEL SECURITY;` in your Supabase SQL Editor.'
          );
        } else {
          Alert.alert('Control Error', updateError.message);
        }
      } else {
        setIsRecording(nextState);
      }
    } catch (err) {
      console.error('Failed to update recording state:', err);
    } finally {
      setIsSyncing(false);
    }
  };

  // Play incoming audio file
  const playAudioStream = async (url) => {
    try {
      console.log('Playing audio stream:', url);
      setStatusMessage('Streaming audio from Transmitter Node...');
      player.replace({ uri: url });
      player.play();
    } catch (err) {
      console.error('Error playing audio stream:', err);
      setStatusMessage('Audio playback failed');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header Info */}
      <Text style={styles.deviceTitle}>COMMAND TERMINAL (DEVICE A)</Text>
      <Text style={styles.statusBanner}>{statusMessage}</Text>

      {/* Main Remote Trigger Control Button */}
      <TouchableOpacity
        style={[
          styles.controlButton,
          isRecording ? styles.stopButton : styles.startButton,
        ]}
        onPress={toggleRecordingState}
        disabled={isSyncing}
        activeOpacity={0.8}
      >
        {isSyncing ? (
          <ActivityIndicator color="#ffffff" size="large" />
        ) : (
          <>
            <View style={styles.buttonIconRing}>
              <View
                style={[
                  styles.buttonInnerDot,
                  isRecording ? styles.dotRecording : styles.dotIdle,
                ]}
              />
            </View>
            <Text style={styles.controlButtonText}>
              {isRecording ? 'STOP LISTENING' : 'LISTEN NOW'}
            </Text>
            <Text style={styles.controlButtonSubtext}>
              {isRecording
                ? 'Transmitter node is capturing audio...'
                : 'Tap to trigger remote mic on Transmitter node'}
            </Text>
          </>
        )}
      </TouchableOpacity>

      {/* Remote Status Indicator Card */}
      <View style={styles.statusCard}>
        <Text style={styles.statusCardLabel}>REMOTE TRANSMITTER STATUS</Text>
        <View style={styles.statusRow}>
          <View
            style={[
              styles.indicatorDot,
              isRecording ? styles.dotActive : styles.dotInactive,
            ]}
          />
          <Text style={styles.statusCardValue}>
            {isRecording ? 'TRANSMITTER RECORDING ACTIVE' : 'TRANSMITTER IDLE'}
          </Text>
        </View>
      </View>

      {/* Audio Stream Playback Card */}
      {currentAudioUrl && (
        <View style={styles.playerCard}>
          <Text style={styles.playerTitle}>AUDIO RECEIVER STREAM</Text>
          <Text style={styles.playerUrl} numberOfLines={1}>
            {currentAudioUrl}
          </Text>
          <TouchableOpacity
            style={styles.replayButton}
            onPress={() => playAudioStream(currentAudioUrl)}
          >
            <Text style={styles.replayButtonText}>▶ REPLAY LAST AUDIO</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deviceTitle: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 8,
  },
  statusBanner: {
    color: '#cbd5e1',
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 36,
    paddingHorizontal: 16,
  },
  controlButton: {
    width: 240,
    height: 240,
    borderRadius: 120,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 12,
    marginBottom: 36,
  },
  startButton: {
    backgroundColor: '#16a34a',
    shadowColor: '#22c55e',
  },
  stopButton: {
    backgroundColor: '#dc2626',
    shadowColor: '#ef4444',
  },
  buttonIconRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  buttonInnerDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  dotIdle: {
    backgroundColor: '#ffffff',
  },
  dotRecording: {
    backgroundColor: '#fee2e2',
  },
  controlButtonText: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 1,
    textAlign: 'center',
  },
  controlButtonSubtext: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 11,
    marginTop: 6,
    textAlign: 'center',
  },
  statusCard: {
    backgroundColor: '#1e293b',
    borderColor: '#334155',
    borderWidth: 1,
    padding: 16,
    borderRadius: 16,
    width: '100%',
    alignItems: 'center',
  },
  statusCardLabel: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  indicatorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  dotActive: {
    backgroundColor: '#ef4444',
  },
  dotInactive: {
    backgroundColor: '#64748b',
  },
  statusCardValue: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '700',
  },
  playerCard: {
    marginTop: 20,
    backgroundColor: '#1e293b',
    borderColor: '#38bdf8',
    borderWidth: 1,
    padding: 16,
    borderRadius: 16,
    width: '100%',
    alignItems: 'center',
  },
  playerTitle: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  playerUrl: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 4,
    marginBottom: 12,
  },
  replayButton: {
    backgroundColor: '#0284c7',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  replayButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
});
