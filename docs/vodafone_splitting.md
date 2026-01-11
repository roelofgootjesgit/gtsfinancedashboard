# Vodafone Facturen Splitsen

Vodafone facturen bevatten vaak meerdere boekingsregels met verschillende grootboek codes:
- **BTW vrij** deel → Grootboek: **4410 - Telefoon** (0% BTW)
- **BTW 21%** deel → Grootboek: **4410 - Telefoon** (21% BTW)
- **Lease aflossing** → Grootboek: **900 - Lease** (0% BTW)

## Aanpak

### Optie 1: Automatische Splitsing (Aanbevolen)
De Edge Function kan proberen verschillende bedragen te extraheren uit de PDF. We implementeren logica in de frontend die:

1. Detecteert of een factuur van Vodafone is (bedrijfsnaam matching)
2. Probeert bedragen te splitsen op basis van:
   - BTW bedragen in de factuur
   - Herkende regels zoals "Abonnement", "Toestel", "Aflossing", "Lease"
3. Maakt meerdere `invoice_lines` records aan in plaats van één factuur record

### Optie 2: Handmatige Splitsing UI
Na het uploaden van een Vodafone factuur:
- Toon een UI waar de gebruiker de bedragen handmatig kan splitsen
- Voeg regels toe met verschillende grootboek codes
- Sla op als `invoice_lines`

### Optie 3: Simpele Automatische Splitsing (Startpunt)
Bij detectie van Vodafone:
- Split het totaal bedrag proportioneel:
  - 60% → 4410 (Telefoon BTW vrij) - gebaseerd op gemiddelde
  - 30% → 4410 (Telefoon BTW 21%) - als BTW aanwezig is
  - 10% → 900 (Lease) - als lease component aanwezig is

## Implementatie

We gaan voor **Optie 1** met fallback naar **Optie 3** als automatische detectie niet werkt.

## Database Structuur

Gebruik `invoice_lines` tabel (zie `docs/invoice_lines_table.sql`):
- Eén factuur kan meerdere regels hebben
- Elke regel heeft eigen grootboek code, bedrag en BTW
- Totale som van alle regels = totaal factuurbedrag

## Export

Bij export moeten alle regels worden meegenomen:
- Excel: Eén rij per `invoice_line` in plaats van één rij per factuur
- PDF naming: Gebruik eerste/hoofd grootboek code of meerdere codes in naam

