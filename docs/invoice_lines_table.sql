-- Invoice Lines Tabel voor Splitsing van Facturen
-- Deze tabel maakt het mogelijk om één factuur op te splitsen in meerdere boekingsregels
-- Bijvoorbeeld: Vodafone facturen met BTW vrij, BTW 21%, en Lease aflossing
--
-- Voer deze query uit in Supabase SQL Editor

CREATE TABLE IF NOT EXISTS invoice_lines (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  ledger_account TEXT NOT NULL,
  ledger_description TEXT,
  amount_net DECIMAL(10,2) NOT NULL,
  btw_amount DECIMAL(10,2) DEFAULT 0,
  btw_percentage INTEGER DEFAULT 0,
  amount_total DECIMAL(10,2) NOT NULL,
  line_description TEXT, -- Bijvoorbeeld: "Abonnement BTW vrij", "Toestel BTW 21%", "Aflossing telefoon"
  line_number INTEGER DEFAULT 1, -- Volgorde van de regel binnen de factuur
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes voor snellere queries
CREATE INDEX IF NOT EXISTS idx_invoice_lines_invoice_id ON invoice_lines(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_lines_ledger_account ON invoice_lines(ledger_account);

-- RLS Policies
ALTER TABLE invoice_lines ENABLE ROW LEVEL SECURITY;

-- Policy: Authenticated users can read invoice lines
DROP POLICY IF EXISTS "Allow authenticated users to read invoice lines" ON invoice_lines;
CREATE POLICY "Allow authenticated users to read invoice lines"
ON invoice_lines FOR SELECT
TO authenticated
USING (true);

-- Policy: Authenticated users can insert invoice lines
DROP POLICY IF EXISTS "Allow authenticated users to insert invoice lines" ON invoice_lines;
CREATE POLICY "Allow authenticated users to insert invoice lines"
ON invoice_lines FOR INSERT
TO authenticated
WITH CHECK (true);

-- Policy: Authenticated users can update invoice lines
DROP POLICY IF EXISTS "Allow authenticated users to update invoice lines" ON invoice_lines;
CREATE POLICY "Allow authenticated users to update invoice lines"
ON invoice_lines FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

-- Policy: Authenticated users can delete invoice lines
DROP POLICY IF EXISTS "Allow authenticated users to delete invoice lines" ON invoice_lines;
CREATE POLICY "Allow authenticated users to delete invoice lines"
ON invoice_lines FOR DELETE
TO authenticated
USING (true);

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_invoice_lines_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_invoice_lines_timestamp
BEFORE UPDATE ON invoice_lines
FOR EACH ROW
EXECUTE FUNCTION update_invoice_lines_updated_at();

-- ============================================
-- VOORBEELD: Hoe Vodafone factuur te splitsen
-- ============================================
-- Stel: Vodafone factuur van €100 totaal:
-- - €50 BTW vrij (4410 - Telefoon)
-- - €30 BTW 21% = €36.30 totaal (4410 - Telefoon)
-- - €13.70 Lease aflossing (900 - Lease)
--
-- INSERT INTO invoice_lines (invoice_id, ledger_account, ledger_description, amount_net, btw_amount, btw_percentage, amount_total, line_description, line_number)
-- VALUES 
--   ('invoice-uuid-here', '4410', 'Telefoon', 50.00, 0, 0, 50.00, 'Abonnement BTW vrij', 1),
--   ('invoice-uuid-here', '4410', 'Telefoon', 30.00, 6.30, 21, 36.30, 'Toestel BTW 21%', 2),
--   ('invoice-uuid-here', '900', 'Lease', 13.70, 0, 0, 13.70, 'Aflossing telefoon', 3);

