-- =========================================================================
-- SUPABASE POSTGRESQL DATABASE & REALTIME SETUP SCRIPT
-- OmniPulse Audio Transceiver - Remote Controls Table Fix
-- =========================================================================

-- 1. Create remote_controls table
CREATE TABLE IF NOT EXISTS public.remote_controls (
    id INT PRIMARY KEY,
    is_recording BOOLEAN NOT NULL DEFAULT FALSE,
    audio_url TEXT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Insert initial state row (id = 1, is_recording = false)
INSERT INTO public.remote_controls (id, is_recording, audio_url)
VALUES (1, FALSE, NULL)
ON CONFLICT (id) DO UPDATE 
SET is_recording = EXCLUDED.is_recording, 
    audio_url = EXCLUDED.audio_url;

-- 3. Enable Supabase Realtime broadcast publication on remote_controls table
ALTER PUBLICATION supabase_realtime ADD TABLE public.remote_controls;

-- 4. FIX FOR RLS ERROR 42501 (Disable RLS or allow full public access)
-- Option A: Disable RLS on remote_controls table for seamless communication:
ALTER TABLE public.remote_controls DISABLE ROW LEVEL SECURITY;

-- Option B (Alternative): If keeping RLS enabled, grant ALL access to public:
-- DROP POLICY IF EXISTS "Allow all access on remote_controls" ON public.remote_controls;
-- CREATE POLICY "Allow all access on remote_controls" 
-- ON public.remote_controls FOR ALL 
-- USING (true) 
-- WITH CHECK (true);

-- =========================================================================
-- SUPABASE STORAGE BUCKET SETUP INSTRUCTIONS
-- =========================================================================
-- Run the following script in Supabase SQL Editor to ensure public access to 'audio_records' bucket:

INSERT INTO storage.buckets (id, name, public) 
VALUES ('audio_records', 'audio_records', true)
ON CONFLICT (id) DO NOTHING;

-- Storage Policies for Public Read & Write Access on 'audio_records' bucket
DROP POLICY IF EXISTS "Allow public upload to audio_records" ON storage.objects;
DROP POLICY IF EXISTS "Allow public select from audio_records" ON storage.objects;
DROP POLICY IF EXISTS "Allow public update to audio_records" ON storage.objects;

CREATE POLICY "Allow public upload to audio_records" 
ON storage.objects FOR INSERT 
WITH CHECK (bucket_id = 'audio_records');

CREATE POLICY "Allow public select from audio_records" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'audio_records');

CREATE POLICY "Allow public update to audio_records" 
ON storage.objects FOR UPDATE 
USING (bucket_id = 'audio_records');
