-- Invoices Tabel Structuur Inspecteren
-- Voer deze queries uit in Supabase SQL Editor om de werkelijke structuur te zien

-- ============================================
-- TOON ALLE KOLOMMEN VAN DE INVOICES TABEL
-- ============================================
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'invoices' 
ORDER BY ordinal_position;

-- ============================================
-- TOON EEN VOORBEELD FACTUUR (als er een bestaat)
-- ============================================
SELECT * FROM invoices LIMIT 1;

-- ============================================
-- CONTROLEER WELKE KOLOMMEN NOT NULL ZIJN
-- ============================================
SELECT 
    column_name, 
    data_type, 
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'invoices' 
  AND is_nullable = 'NO'
ORDER BY ordinal_position;

