-- Invoices Tabel RLS Policies
-- Voer deze queries uit in Supabase SQL Editor

-- ============================================
-- ENABLE ROW LEVEL SECURITY
-- ============================================
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

-- ============================================
-- SELECT POLICY
-- ============================================
DROP POLICY IF EXISTS "Allow authenticated users to read invoices" ON invoices;

CREATE POLICY "Allow authenticated users to read invoices"
ON invoices FOR SELECT
TO authenticated
USING (true);

-- ============================================
-- INSERT POLICY
-- ============================================
DROP POLICY IF EXISTS "Allow authenticated users to insert invoices" ON invoices;

CREATE POLICY "Allow authenticated users to insert invoices"
ON invoices FOR INSERT
TO authenticated
WITH CHECK (true);

-- ============================================
-- UPDATE POLICY
-- ============================================
DROP POLICY IF EXISTS "Allow authenticated users to update invoices" ON invoices;

CREATE POLICY "Allow authenticated users to update invoices"
ON invoices FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

-- ============================================
-- DELETE POLICY (BELANGRIJK VOOR "WIS ALLE FACTUREN" KNOOP)
-- ============================================
DROP POLICY IF EXISTS "Allow authenticated users to delete invoices" ON invoices;

CREATE POLICY "Allow authenticated users to delete invoices"
ON invoices FOR DELETE
TO authenticated
USING (true);

-- ============================================
-- VERIFICATIE
-- ============================================
-- Controleer of alle policies zijn aangemaakt:
-- SELECT * FROM pg_policies WHERE tablename = 'invoices';

