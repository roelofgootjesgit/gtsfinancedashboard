# Grootboek Nummers Overzicht

Dit document bevat alle grootboek nummers die gebruikt worden in het GTS Dashboard systeem.

## Inkoop / Kosten (INKOOP facturen)

| Nummer | Omschrijving | Gebruik |
|--------|--------------|---------|
| **7015** | Inkopen 21% | Standaard inkoop met 21% BTW |
| **4205** | Klein materiaal | Kleine materialen en gereedschappen |
| **4310** | Brandstof | Brandstofkosten voor voertuigen |
| **4320** | Onderhoud auto | Auto onderhoud en reparaties |
| **4330** | Verzekering auto | Autoverzekering |
| **4340** | Wegenbelasting | Wegenbelasting |
| **4410** | Telefoon | Telefoon- en communicatiekosten |
| **4420** | Abonnementen | Diverse abonnementen |
| **4470** | Accountant | Accountantskosten |
| **4520** | Bankkosten | Bank- en transactiekosten |
| **710** | Privé | Privé uitgaven |
| **900** | Lease | Leasekosten |
| **910** | Rente lease | Rente op lease |
| **4490** | Overig | Overige algemene kosten (default) |

## Verkoop / Omzet (VERKOOP facturen)

| Nummer | Omschrijving | Gebruik |
|--------|--------------|---------|
| **8000** | Omzet 21% | Verkoop met 21% BTW (standaard) |
| **8015** | Omzet 9% | Verkoop met 9% BTW |
| **8020** | Omzet verlegd / BTW Verlegd | Verkoop met verlegde BTW |

## Notities

- **7015** is de standaard voor inkoop facturen met 21% BTW
- **4490** is de default voor inkoop facturen zonder specifieke match
- **8000** is de standaard voor verkoop facturen met 21% BTW
- **8020** wordt gebruikt voor verkoop met verlegde BTW (ook zichtbaar in transacties dropdown)
- Grootboek nummers worden automatisch toegewezen op basis van categorisatie regels
- Handmatige toewijzing is mogelijk via de dropdowns in de Facturen en Transacties tabs

## Gebruik in Code

De grootboek nummers worden gebruikt in:
- `assets/js/app.js` - Dropdowns in Facturen en Transacties tabs
- `docs/parse-invoice-function-updated.ts` - Automatische toewijzing voor VERKOOP facturen
- Categorisatie regels in Supabase database (`categorization_rules` tabel)

