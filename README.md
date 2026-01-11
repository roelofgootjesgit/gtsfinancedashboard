# GTS Afbouw - Dashboard

Automatisch factuur verwerkingssysteem met dashboard.

## Features
- ✅ Automatische email monitoring (Gmail Pub/Sub)
- ✅ OCR factuur parsing (Google Document AI)
- ✅ Automatische categorisatie (47+ regels)
- ✅ Grootboek toewijzing (iMuis codes)
- ✅ Slimme bedrijfsnaam detectie (INKOOP vs VERKOOP)
- ✅ Bestandsnaam generator
- 🚧 Dashboard voor overzicht
- ⏳ CSV import betaaldata
- ⏳ Export voor boekhouder

## Tech Stack
- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Supabase (PostgreSQL, Edge Functions, Storage)
- **OCR:** Google Document AI
- **Email:** Gmail API + Pub/Sub

## Lokaal Testen
```bash
# Start Python server
python -m http.server 8000

# Open browser
http://localhost:8000/dashboard.html
```

## Project Structuur
```
gts-dashboard/
├── dashboard.html          # Hoofd dashboard
├── assets/
│   ├── css/style.css      # Styling
│   ├── js/app.js          # JavaScript logica
│   └── images/            # Logo's, iconen
└── docs/                  # Documentatie
```

## Supabase Setup

**Database Tables:**
- `invoices` - Alle facturen
- `categorization_rules` - Categorisatie regels (47+)
- `processed_emails` - Verwerkte emails
- `bank_transactions` - Bank transacties uit CSV imports

**Edge Functions:**
- `parse-invoice` - OCR parsing + categorisatie
- `gmail-webhook` - Email webhook handler
- `rename-and-copy-invoice` - Bestand hernoemen

**Storage Buckets:**
- `raw_input` - Originele PDFs
- `processed_output` - Hernoemde PDFs (DATUM_BEDRIJF_NR_GROOTBOEK_BTW.pdf)

## Bestandsnaam Format
```
VERVALDATUM_BEDRIJF_FACTUURNR_GROOTBOEK_BTW.pdf

Voorbeeld:
2025-11-09_BOUWMAAT_587995_7015_BTW21.pdf
```

## Changelog

### 2025-12-22
- ✅ Automatische categorisatie systeem (47 regels)
- ✅ Slimme bedrijfsnaam detectie (INKOOP vs VERKOOP)
- ✅ Bestandsnaam generator
- ✅ Dashboard basis opzet
- ✅ Git repository setup

## TODO
- [ ] Dashboard facturen tabel compleet maken
- [ ] Filters (maand/jaar/type)
- [ ] Edit grootboek functie
- [ ] Download functie per factuur
- [ ] CSV import voor betaaldata
- [ ] Export functie (ZIP + Excel)