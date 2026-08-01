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

export default function CameraScreen() {
  // Prevent screen from sleeping while in Transmitter Mode
  useKeepAwake();

  const [isMonitorEnabled, setIsMonitorEnabled] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Transmitter Node is OFF');
  const [lastUploadedUrl, setLastUploadedUrl] = useState(null);

  // Ref to track recording state synchronously across async closures
  const isRecordingRef = useRef(false);

  // Initialize expo-audio recorder safely
  const recordingOptions = RecordingPreset && RecordingPreset.HIGH_QUALITY 
    ? RecordingPreset.HIGH_QUALITY 
    : { extension: '.m4a', sampleRate: 44100, numberOfChannels: 2, bitRate: 128000 };
    
  const audioRecorder = useAudioRecorder(recordingOptions);
  
  // Animation for pulse indicator during active recording
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Start continuous pulse animation when recording is active
  useEffect(() => {
    let animation;
    if (isRecording) {
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1.0,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      );
      animation.start();
    } else {
      pulseAnim.setValue(1);
    }
    return () => animation && animation.stop();
  }, [isRecording]);

  // Set audio mode for background execution on initial render
  useEffect(() => {
    if (AudioModule && AudioModule.setAudioModeAsync) {
      AudioModule.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        shouldDuckAndroid: false,
      }).catch((err) => console.log('AudioModule mode init error:', err));
    }
  }, []);

  // Request explicit microphone permissions and enable monitor mode
  const handleEnableMonitorMode = async () => {
    try {
      setStatusMessage('Requesting Microphone Permissions...');
      
      // Configure audio session for background recording & playback
      if (AudioModule.setAudioModeAsync) {
        await AudioModule.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: true,
          shouldDuckAndroid: false,
        });
      }

      const response = await AudioModule.requestRecordingPermissionsAsync();
      
      if (!response.granted) {
        Alert.alert(
          'Permission Denied',
          'Microphone permission is required to capture and stream audio in Transmitter Mode.'
        );
        setStatusMessage('Permission Denied');
        setHasPermission(false);
        return;
      }

      setHasPermission(true);
      setIsMonitorEnabled(true);
      setStatusMessage('Transmitter Node Active - Waiting for Remote Trigger...');

      // Fetch initial database state
      const { data } = await supabase
        .from('remote_controls')
        .select('is_recording')
        .eq('id', 1)
        .maybeSingle();

      if (data && data.is_recording) {
        await startRecordingProcess();
      }
    } catch (error) {
      console.error('Error enabling monitor mode:', error);
      Alert.alert('Initialization Error', error.message);
      setStatusMessage('Error starting Transmitter Node');
    }
  };

  // Realtime Supabase Subscription setup
  useEffect(() => {
    if (!isMonitorEnabled) return;

    console.log('Subscribing to remote_controls Realtime channel on Transmitter Node...');
    const channel = supabase
      .channel('camera_device_channel')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'remote_controls',
          filter: 'id=eq.1',
        },
        async (payload) => {
          console.log('Realtime database payload received on Transmitter:', payload);
          const shouldRecord = payload.new.is_recording;

          if (shouldRecord) {
            await startRecordingProcess();
          } else {
            await stopAndUploadRecordingProcess();
          }
        }
      )
      .subscribe((status) => {
        console.log('Realtime subscription status:', status);
        if (status === 'SUBSCRIBED') {
          setStatusMessage('Connected to Supabase Realtime Stream');
        }
      });

    return () => {
      console.log('Unsubscribing from camera_device_channel');
      supabase.removeChannel(channel);
    };
  }, [isMonitorEnabled]);

  // Start Audio Recording
  const startRecordingProcess = async () => {
    try {
      if (isRecordingRef.current) return;
      console.log('Starting audio recording...');
      setStatusMessage('Recording active...');
      setIsRecording(true);
      isRecordingRef.current = true;

      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
    } catch (err) {
      console.error('Failed to start recording:', err);
      setIsRecording(false);
      isRecordingRef.current = false;
      setStatusMessage('Failed to start recording');
    }
  };

  // Stop Recording, Upload to Supabase Storage using React Native FormData, and update DB row with URL
  const stopAndUploadRecordingProcess = async () => {
    try {
      console.log('Checking recording ref state:', isRecordingRef.current);
      if (!isRecordingRef.current) {
        console.log('Recorder was not active, skipping stop process.');
        return;
      }

      console.log('Stopping audio recording...');
      setStatusMessage('Stopping recording & uploading to Supabase...');
      setIsRecording(false);
      isRecordingRef.current = false;
      setIsUploading(true);

      await audioRecorder.stop();
      const localUri = audioRecorder.uri;
      console.log('Audio file created at local path:', localUri);

      if (!localUri) {
        throw new Error('No local audio URI generated by recorder.');
      }

      const fileName = `audio_${Date.now()}.m4a`;
      const filePath = `recordings/${fileName}`;

      // Construct React Native native FormData object to prevent fetch(file://) network request failure
      const formData = new FormData();
      formData.append('file', {
        uri: localUri,
        name: fileName,
        type: 'audio/m4a',
      });

      console.log('Uploading audio FormData to Supabase Storage (audio_records bucket)...');
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('audio_records')
        .upload(filePath, formData, {
          contentType: 'audio/m4a',
          upsert: true,
        });

      if (uploadError) {
        console.error('Supabase Storage Upload Error:', uploadError);
        Alert.alert(
          'Supabase Storage Error',
          `Upload failed: ${uploadError.message}. Make sure the bucket 'audio_records' exists in your Supabase Storage dashboard with Public turned ON.`
        );
        throw uploadError;
      }

      // Retrieve Public URL of uploaded audio file
      const { data: publicUrlData } = supabase.storage
        .from('audio_records')
        .getPublicUrl(filePath);

      const publicUrl = publicUrlData.publicUrl;
      console.log('File uploaded successfully! Public Audio URL:', publicUrl);
      setLastUploadedUrl(publicUrl);

      // Update database row (id = 1) with new audio_url
      const { error: dbError } = await supabase
        .from('remote_controls')
        .update({ audio_url: publicUrl, is_recording: false })
        .eq('id', 1);

      if (dbError) {
        console.error('Supabase DB Update Error:', dbError);
        throw dbError;
      }

      setStatusMessage('Audio uploaded & synchronized! Ready on Command Terminal.');
    } catch (err) {
      console.error('Stop & Upload Error:', err);
      setStatusMessage(`Upload failed: ${err.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <View style={[styles.container, isRecording && styles.containerRecordingActive]}>
      {/* Dynamic Header */}
      <Text style={styles.deviceTitle}>TRANSMITTER NODE (DEVICE B)</Text>
      <Text style={styles.statusBanner}>{statusMessage}</Text>

      {/* Main Mode Button */}
      {!isMonitorEnabled ? (
        <TouchableOpacity
          style={styles.enableButton}
          onPress={handleEnableMonitorMode}
          activeOpacity={0.8}
        >
          <Text style={styles.enableButtonText}>INITIALIZE TRANSMITTER NODE</Text>
          <Text style={styles.enableButtonSubtext}>
            Tap to authorize mic & await remote trigger commands
          </Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.monitorActiveCard}>
          <Text style={styles.activeText}>✓ Transmitter Node Active</Text>
          <Text style={styles.activeSubtext}>
            Listening for control signals from Command Terminal...
          </Text>
        </View>
      )}

      {/* Massive Red Active Recording UI Banner */}
      {isRecording && (
        <View style={styles.recordingCardOverlay}>
          <Animated.View
            style={[
              styles.pulseDot,
              { transform: [{ scale: pulseAnim }] },
            ]}
          />
          <Text style={styles.recordingActiveTitle}>RECORDING ACTIVE</Text>
          <Text style={styles.recordingActiveSubtext}>
            Audio stream currently capturing environment audio...
          </Text>
        </View>
      )}

      {/* Uploading Indicator */}
      {isUploading && (
        <View style={styles.uploadingContainer}>
          <ActivityIndicator size="large" color="#38bdf8" />
          <Text style={styles.uploadingText}>Uploading audio to Supabase Storage...</Text>
        </View>
      )}

      {/* Last Upload Info */}
      {lastUploadedUrl && !isRecording && (
        <View style={styles.lastUploadContainer}>
          <Text style={styles.lastUploadTitle}>Last Uploaded Record:</Text>
          <Text style={styles.lastUploadUrl} numberOfLines={1}>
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
    backgroundColor: '#0f172a',
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  containerRecordingActive: {
    backgroundColor: '#450a0a',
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
    marginBottom: 30,
    paddingHorizontal: 16,
  },
  enableButton: {
    backgroundColor: '#2563eb',
    paddingVertical: 20,
    paddingHorizontal: 28,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 15,
    elevation: 8,
    width: '100%',
  },
  enableButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1,
  },
  enableButtonSubtext: {
    color: '#93c5fd',
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
  },
  monitorActiveCard: {
    backgroundColor: '#1e293b',
    borderColor: '#334155',
    borderWidth: 1,
    padding: 20,
    borderRadius: 16,
    width: '100%',
    alignItems: 'center',
  },
  activeText: {
    color: '#4ade80',
    fontSize: 18,
    fontWeight: '700',
  },
  activeSubtext: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  recordingCardOverlay: {
    backgroundColor: '#dc2626',
    borderRadius: 24,
    padding: 32,
    width: '100%',
    alignItems: 'center',
    marginTop: 24,
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 12,
  },
  pulseDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    marginBottom: 16,
  },
  recordingActiveTitle: {
    color: '#ffffff',
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: 2,
  },
  recordingActiveSubtext: {
    color: '#fca5a5',
    fontSize: 13,
    marginTop: 8,
    textAlign: 'center',
  },
  uploadingContainer: {
    marginTop: 24,
    alignItems: 'center',
  },
  uploadingText: {
    color: '#38bdf8',
    fontSize: 14,
    marginTop: 10,
    fontWeight: '600',
  },
  lastUploadContainer: {
    marginTop: 32,
    backgroundColor: '#1e293b',
    padding: 16,
    borderRadius: 12,
    width: '100%',
  },
  lastUploadTitle: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '600',
  },
  lastUploadUrl: {
    color: '#38bdf8',
    fontSize: 12,
    marginTop: 4,
  },
});
