-- Storage RLS Policies voor raw_input en processed_output buckets
-- Voer deze queries uit in Supabase SQL Editor

-- ============================================
-- BELANGRIJK: Zorg eerst dat de buckets bestaan!
-- ============================================
-- Ga naar Supabase Dashboard → Storage → Create Bucket
-- Maak de buckets aan als ze nog niet bestaan:
-- - raw_input (public: false)
-- - processed_output (public: false)

-- ============================================
-- RAW_INPUT BUCKET POLICIES
-- ============================================
-- Deze bucket is voor het uploaden van originele PDF facturen

-- Verwijder bestaande policies eerst (als ze bestaan)
DROP POLICY IF EXISTS "Allow authenticated users to upload to raw_input" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to read from raw_input" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to delete from raw_input" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users full access to raw_input" ON storage.objects;

-- Policy: Allow authenticated users to upload files to raw_input
CREATE POLICY "Allow authenticated users to upload to raw_input"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'raw_input');

-- Policy: Allow authenticated users to read files from raw_input
CREATE POLICY "Allow authenticated users to read from raw_input"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'raw_input');

-- Policy: Allow authenticated users to delete files from raw_input
CREATE POLICY "Allow authenticated users to delete from raw_input"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'raw_input');

-- ============================================
-- PROCESSED_OUTPUT BUCKET POLICIES
-- ============================================
-- Deze bucket is voor hernoemde PDF facturen

-- Verwijder bestaande policies eerst (als ze bestaan)
DROP POLICY IF EXISTS "Allow authenticated users to read from processed_output" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to download from processed_output" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to update processed_output" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to insert to processed_output" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to delete from processed_output" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users full access to processed_output" ON storage.objects;

-- Policy: Allow authenticated users to read files from processed_output
CREATE POLICY "Allow authenticated users to read from processed_output"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'processed_output');

-- Policy: Allow authenticated users to update files in processed_output (for renaming)
CREATE POLICY "Allow authenticated users to update processed_output"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'processed_output')
WITH CHECK (bucket_id = 'processed_output');

-- Policy: Allow authenticated users to insert files in processed_output (for copying)
CREATE POLICY "Allow authenticated users to insert to processed_output"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'processed_output');

-- Policy: Allow authenticated users to delete files from processed_output
CREATE POLICY "Allow authenticated users to delete from processed_output"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'processed_output');

-- ============================================
-- ALTERNATIEF: Als bovenstaande niet werkt, gebruik deze (minder restrictief)
-- ============================================
-- Let op: Deze policies zijn minder restrictief en geven volledige toegang
-- Gebruik deze alleen als de specifieke policies hierboven niet werken

-- Uncomment de onderstaande regels en voer ze uit:

/*
-- Verwijder alle bestaande policies eerst
DROP POLICY IF EXISTS "Allow authenticated users to upload to raw_input" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to read from raw_input" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to delete from raw_input" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to read from processed_output" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to update processed_output" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to insert to processed_output" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to delete from processed_output" ON storage.objects;

-- Volledige toegang voor raw_input
CREATE POLICY "Allow authenticated users full access to raw_input"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'raw_input')
WITH CHECK (bucket_id = 'raw_input');

-- Volledige toegang voor processed_output
CREATE POLICY "Allow authenticated users full access to processed_output"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'processed_output')
WITH CHECK (bucket_id = 'processed_output');
*/

