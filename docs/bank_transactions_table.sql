-- Bank Transacties Tabel
-- Voer deze query uit in Supabase SQL Editor

CREATE TABLE IF NOT EXISTS bank_transactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  name TEXT,
  description TEXT,
  csv_source TEXT,
  invoice_id UUID REFERENCES invoices(id),
  tegenrekening_iban TEXT,
  bic TEXT,
  factuurnummer TEXT,
  csv_data JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes voor snellere queries
CREATE INDEX IF NOT EXISTS idx_bank_transactions_date ON bank_transactions(date);
CREATE INDEX IF NOT EXISTS idx_bank_transactions_invoice_id ON bank_transactions(invoice_id);
CREATE INDEX IF NOT EXISTS idx_bank_transactions_csv_source ON bank_transactions(csv_source);

-- RLS Policies (optioneel, pas aan naar je behoeften)
ALTER TABLE bank_transactions ENABLE ROW LEVEL SECURITY;

-- Policy: Authenticated users can read all transactions
CREATE POLICY "Allow authenticated users to read transactions"
ON bank_transactions FOR SELECT
TO authenticated
USING (true);

-- Policy: Authenticated users can insert transactions
CREATE POLICY "Allow authenticated users to insert transactions"
ON bank_transactions FOR INSERT
TO authenticated
WITH CHECK (true);

-- Policy: Authenticated users can update transactions
CREATE POLICY "Allow authenticated users to update transactions"
ON bank_transactions FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

-- Policy: Authenticated users can delete transactions
CREATE POLICY "Allow authenticated users to delete transactions"
ON bank_transactions FOR DELETE
TO authenticated
USING (true);

-- ============================================
-- NIEUWE KOLOMMEN TOEVOEGEN (als tabel al bestaat)
-- ============================================
-- Voer deze queries uit als de tabel al bestaat en je de nieuwe kolommen wilt toevoegen

ALTER TABLE bank_transactions 
ADD COLUMN IF NOT EXISTS tegenrekening_iban TEXT,
ADD COLUMN IF NOT EXISTS bic TEXT,
ADD COLUMN IF NOT EXISTS factuurnummer TEXT,
ADD COLUMN IF NOT EXISTS csv_data JSONB,
ADD COLUMN IF NOT EXISTS ledger_account TEXT;

-- ============================================
-- ALLE TRANSACTIES VERWIJDEREN
-- ============================================
-- ⚠️ LET OP: Dit verwijdert ALLE transacties uit de database!
-- Voer deze queries uit om alle CSV data te verwijderen en opnieuw te beginnen

-- Stap 1: Zorg dat DELETE policy bestaat (verwijder eerst als deze al bestaat, dan maak opnieuw)
DROP POLICY IF EXISTS "Allow authenticated users to delete transactions" ON bank_transactions;
CREATE POLICY "Allow authenticated users to delete transactions"
ON bank_transactions FOR DELETE
TO authenticated
USING (true);

-- Stap 2: Verwijder alle transacties
DELETE FROM bank_transactions;

-- Stap 3: Controleer hoeveel er zijn verwijderd (optioneel)
-- SELECT COUNT(*) FROM bank_transactions; -- Zou 0 moeten zijn

-- ============================================
-- DUPLICATEN VERWIJDEREN
-- ============================================
-- Voer deze query uit om duplicates te verwijderen (houdt de oudste versie)

-- Methode 1: Gebruik ROW_NUMBER() (werkt met UUID)
DELETE FROM bank_transactions
WHERE id IN (
    SELECT id
    FROM (
        SELECT id,
               ROW_NUMBER() OVER (
                   PARTITION BY date, amount, name 
                   ORDER BY created_at ASC
               ) as rn
        FROM bank_transactions
    ) t
    WHERE rn > 1
);

-- Alternatief: Als bovenstaande niet werkt, gebruik deze (verwijdert alle behalve de eerste per groep)
-- DELETE FROM bank_transactions
-- WHERE ctid NOT IN (
--     SELECT MIN(ctid)
--     FROM bank_transactions
--     GROUP BY date, amount, name
-- );

