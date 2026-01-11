-- Invoices Tabel - Ontbrekende Kolommen Toevoegen
-- Voer deze queries uit in Supabase SQL Editor als kolommen ontbreken
--
-- Let op: Deze kolommen zijn mogelijk nodig voor de nieuwe batch upload functionaliteit
-- Controleer eerst welke kolommen al bestaan:
-- SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'invoices';

-- ============================================
-- VOEG ONTBREKENDE KOLOMMEN TOE
-- ============================================

-- payment_date: Datum waarop factuur is betaald (wordt ingesteld bij matching met banktransactie)
ALTER TABLE invoices 
ADD COLUMN IF NOT EXISTS payment_date DATE;

-- confidence_score: OCR confidence score (optioneel)
ALTER TABLE invoices 
ADD COLUMN IF NOT EXISTS confidence_score DECIMAL(5,2);

-- ============================================
-- INDEXES VOOR SNELDERE QUERIES
-- ============================================

-- Index voor payment_date (voor filtering op betaald/onbetaald)
CREATE INDEX IF NOT EXISTS idx_invoices_payment_date ON invoices(payment_date);

-- Index voor invoice_date (voor period filtering)
CREATE INDEX IF NOT EXISTS idx_invoices_invoice_date ON invoices(invoice_date);

-- Index voor invoice_number + company (voor duplicate checking)
CREATE INDEX IF NOT EXISTS idx_invoices_number_company ON invoices(invoice_number, company);

-- ============================================
-- VERIFICATIE
-- ============================================
-- Controleer of alle kolommen zijn toegevoegd:
-- SELECT column_name, data_type, is_nullable 
-- FROM information_schema.columns 
-- WHERE table_name = 'invoices' 
-- ORDER BY ordinal_position;

