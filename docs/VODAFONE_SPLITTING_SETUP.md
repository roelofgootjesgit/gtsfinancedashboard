# Vodafone Facturen Automatisch Splitsen - Setup Instructies

## Overzicht

Vodafone facturen worden automatisch gesplitst in meerdere boekingsregels omdat ze verschillende grootboek codes bevatten:
- **BTW vrij** deel (Abonnement/Garant/Eigen risico) → **4410 - Telefoon** (0% BTW)
- **BTW 21%** deel (Toestel/Services) → **4410 - Telefoon** (21% BTW)
- **Lease aflossing** (indien aanwezig) → **900 - Lease** (0% BTW)

## Database Setup

### Stap 1: Maak `invoice_lines` tabel aan

Voer de SQL uit uit `docs/invoice_lines_table.sql` in Supabase SQL Editor:

```sql
-- Zie docs/invoice_lines_table.sql voor volledige SQL
```

Deze tabel maakt het mogelijk om één factuur op te splitsen in meerdere boekingsregels.

### Stap 2: Controleer RLS Policies

De `invoice_lines` tabel heeft RLS (Row Level Security) policies voor:
- SELECT (lezen)
- INSERT (toevoegen)
- UPDATE (aanpassen)
- DELETE (verwijderen)

Zorg dat deze policies correct zijn ingesteld (zie `docs/invoice_lines_table.sql`).

## Hoe het werkt

### Automatische Detectie

1. Bij het uploaden van een factuur detecteert het systeem of het een Vodafone factuur is:
   - Bedrijfsnaam bevat: "vodafone", "vodaphone", "liberteil", "libetrel"

2. Als Vodafone factuur gedetecteerd:
   - **BTW berekening**: Het systeem berekent automatisch:
     - BTW 21% deel excl BTW = BTW bedrag / 0.21
     - BTW 21% deel incl BTW = excl BTW + BTW bedrag
     - BTW vrij deel = Totaal bedrag - BTW 21% deel incl BTW

3. **Splitsing in regels**:
   - Regel 1: BTW vrij (4410 - Telefoon, 0%)
   - Regel 2: BTW 21% (4410 - Telefoon, 21%)
   - Regel 3: Lease (900 - Lease, 0%) - alleen indien gedetecteerd

4. **Validatie**: 
   - Totaal van alle regels moet overeenkomen met het originele totaalbedrag (tolerantie: €0,02)
   - Als het niet klopt, wordt de factuur opgeslagen als normale factuur (niet gesplitst)

### Voorbeeld: Vodafone Factuur Oktober 2025

**Input:**
- Totaal: €97,95
- BTW: €6,93
- Totaal excl BTW: €91,02

**Berekening:**
- BTW 21% excl = €6,93 / 0.21 = €33,00
- BTW 21% incl = €33,00 + €6,93 = €39,93
- BTW vrij = €97,95 - €39,93 = €58,02

**Resultaat:**
- Regel 1: €58,02 (4410 - Telefoon, 0% BTW) - "Abonnement/Garant/Eigen risico BTW vrij"
- Regel 2: €33,00 + €6,93 = €39,93 (4410 - Telefoon, 21% BTW) - "Toestel/Services BTW 21%"

**Totaal controle:** €58,02 + €39,93 = €97,95 ✓

## Edge Function Verbetering (Optioneel)

De Edge Function (`parse-invoice`) kan in de toekomst worden uitgebreid om direct de BTW breakdown te extraheren uit de PDF tekst:

```typescript
// In parse-invoice Edge Function, na BTW berekening:
if (companyName.toLowerCase().includes('vodafone')) {
  // Extract BTW vrij en BTW 21% amounts from PDF text
  const btwVrijMatch = fullText.match(/Btw vrij[\s\S]*?(\d+[.,]\d{2})/i);
  const btw21Match = fullText.match(/Btw diensten[\s\S]*?(\d+[.,]\d{2})/i);
  
  parsedData.btw_vrij_amount = btwVrijMatch ? parseFloat(btwVrijMatch[1].replace(',', '.')) : null;
  parsedData.btw_21_amount = btw21Match ? parseFloat(btw21Match[1].replace(',', '.')) : null;
}
```

Als deze velden beschikbaar zijn, gebruikt `splitVodafoneInvoice` deze in plaats van de berekening.

## Export

Bij export (Excel/ZIP) worden **alle** invoice_lines meegenomen:

### Excel Export
- Eén rij per `invoice_line` in plaats van één rij per factuur
- Elke regel toont: Datum, Bedrijf, Factuurnummer, Grootboek, Bedrag excl BTW, BTW %, BTW Bedrag, Bedrag incl BTW, etc.

### PDF Naming
- Voor gesplitste facturen kan de bestandsnaam worden aangepast om alle grootboek codes te tonen
- Bijvoorbeeld: `2025-10-30_VODAFONE_320123988672_4410-900_BTW21.pdf`
- Of: Meerdere PDFs genereren (één per regel) - **niet aanbevolen**

## Troubleshooting

### Probleem: "invoice_lines tabel bestaat nog niet"
**Oplossing:** Voer `docs/invoice_lines_table.sql` uit in Supabase SQL Editor

### Probleem: "Totaal komt niet overeen" warning
**Oorzaak:** Afrondingsverschillen of onvolledige BTW informatie
**Oplossing:** 
- Controleer de originele factuur BTW specificatie
- Het systeem valt terug op normale factuur opslag (niet gesplitst)
- Handmatige splitsing mogelijk via UI (toekomstige feature)

### Probleem: Geen splitsing bij Vodafone factuur
**Oorzaak:** 
- Bedrijfsnaam matcht niet (check spelling)
- BTW informatie ontbreekt of is 0
- Totaal validatie faalt

**Oplossing:**
- Check console logs voor "STEP 7a" berichten
- Verifieer dat bedrijfsnaam "vodafone" of varianten bevat
- Controleer BTW bedragen in de factuur

## Toekomstige Verbeteringen

1. **Lease detectie**: Automatisch detecteren van lease component uit PDF tekst
2. **Handmatige splitsing UI**: Mogelijkheid om gesplitste facturen handmatig aan te passen
3. **Meerdere providers**: Uitbreiden naar andere providers met vergelijkbare splitsing (KPN, T-Mobile, etc.)
4. **BTW breakdown extractie**: Edge Function aanpassen om direct BTW vrij/21% bedragen uit PDF te halen

