import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Supabase project details
const SUPABASE_URL = 'https://uuhrbfpfjkgbimtaaqpy.supabase.co';

// NOTE: Replace this with your actual Supabase Anon / Public Key from your Supabase Dashboard:
// Settings -> API -> Project API keys -> anon public key
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV1aHJiZnBmamtnYmltdGFhcXB5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU1OTIxMjIsImV4cCI6MjEwMTE2ODEyMn0.Q7n4eKdrGGYFnzqY7Dhrpnx8EbzLjJOxi2nDAB-N52Q';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
