# Edge Function Setup - parse-invoice

De `parse-invoice` Edge Function gebruikt Google Document AI voor OCR parsing van facturen. Deze guide legt uit hoe je de benodigde credentials configureert.

## Vereisten

1. Google Cloud Project met Document AI API ingeschakeld
2. Service Account met Document AI rechten
3. Service Account credentials (JSON key file)

## Stap 1: Google Cloud Setup

### 1.1 Document AI API inschakelen

1. Ga naar [Google Cloud Console](https://console.cloud.google.com/)
2. Selecteer je project (of maak een nieuw project aan)
3. Ga naar **APIs & Services** → **Library**
4. Zoek naar "Document AI API"
5. Klik op **Enable**

### 1.2 Service Account aanmaken

1. Ga naar **IAM & Admin** → **Service Accounts**
2. Klik op **Create Service Account**
3. Geef een naam (bijv. "supabase-document-ai")
4. Klik op **Create and Continue**
5. Geef de rol: **Document AI API User** (of **Document AI API Admin**)
6. Klik op **Done**

### 1.3 Service Account Key downloaden

1. Klik op de aangemaakte Service Account
2. Ga naar tab **Keys**
3. Klik op **Add Key** → **Create new key**
4. Selecteer **JSON**
5. Klik op **Create**
6. Het JSON bestand wordt gedownload - **bewaar dit veilig!**

## Stap 2: Supabase Edge Function Configuratie

### 2.1 Secrets toevoegen

1. Ga naar [Supabase Dashboard](https://app.supabase.com/)
2. Selecteer je project
3. Ga naar **Edge Functions** in het linker menu
4. Klik op **parse-invoice**
5. Ga naar tab **Settings**
6. Scroll naar **Secrets**

### 2.2 Vereiste Secrets

Voeg de volgende secrets toe:

#### GOOGLE_CLOUD_PROJECT_ID
- **Waarde**: Je Google Cloud Project ID (bijv. "my-project-123456")
- **Hoe te vinden**: Google Cloud Console → Project Settings → Project ID

#### GOOGLE_CLOUD_CREDENTIALS
- **Waarde**: De volledige inhoud van het gedownloade JSON key bestand
- **Format**: Plak de volledige JSON (begin met `{` en eindig met `}`)
- **Voorbeeld**:
  ```json
  {
    "type": "service_account",
    "project_id": "my-project-123456",
    "private_key_id": "...",
    "private_key": "-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n",
    "client_email": "supabase-document-ai@my-project-123456.iam.gserviceaccount.com",
    "client_id": "...",
    "auth_uri": "https://accounts.google.com/o/oauth2/auth",
    "token_uri": "https://oauth2.googleapis.com/token",
    "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
    "client_x509_cert_url": "..."
  }
  ```

### 2.3 Secrets toevoegen in Supabase

1. Klik op **Add new secret**
2. **Name**: `GOOGLE_CLOUD_PROJECT_ID`
3. **Value**: Je project ID
4. Klik op **Save**

5. Klik op **Add new secret** (opnieuw)
6. **Name**: `GOOGLE_CLOUD_CREDENTIALS`
7. **Value**: Plak de volledige JSON inhoud
8. Klik op **Save**

## Stap 3: Edge Function Code Controleren

De Edge Function moet de volgende environment variables gebruiken:

```typescript
const projectId = Deno.env.get('GOOGLE_CLOUD_PROJECT_ID');
const credentials = JSON.parse(Deno.env.get('GOOGLE_CLOUD_CREDENTIALS') || '{}');
```

## Stap 4: Testen

1. Upload een factuur via het dashboard
2. Controleer de Edge Function logs:
   - Ga naar **Edge Functions** → **parse-invoice** → **Logs**
3. Als er nog fouten zijn, controleer:
   - Of de secrets correct zijn toegevoegd
   - Of de Service Account de juiste rechten heeft
   - Of Document AI API is ingeschakeld

## Troubleshooting

### Fout: "File URL is required"
- **Oorzaak**: Edge Function verwacht `file_url` parameter
- **Oplossing**: Zorg dat de frontend een signed URL genereert en doorgeeft

### Fout: "Google Cloud credentials not found"
- **Oorzaak**: Secrets zijn niet correct geconfigureerd
- **Oplossing**: Controleer of `GOOGLE_CLOUD_PROJECT_ID` en `GOOGLE_CLOUD_CREDENTIALS` zijn toegevoegd

### Fout: "Permission denied" of "API not enabled"
- **Oorzaak**: Document AI API is niet ingeschakeld of Service Account heeft geen rechten
- **Oplossing**: 
  1. Controleer of Document AI API is ingeschakeld in Google Cloud Console
  2. Controleer of de Service Account de rol "Document AI API User" heeft

### Fout: "Invalid credentials"
- **Oorzaak**: JSON credentials zijn onjuist of corrupt
- **Oplossing**: Download een nieuwe key van de Service Account en voeg deze opnieuw toe

## Edge Function Code Voorbeeld

De `parse-invoice` Edge Function moet beide scenario's ondersteunen:
1. **Email/Webhook flow**: Ontvangt `file_url` (directe Gmail attachment URL of signed URL)
2. **Handmatige upload flow**: Ontvangt `filename` en `bucket`, haalt zelf het bestand op uit Supabase Storage

Hier is een voorbeeld van hoe de function zou moeten werken:

```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

serve(async (req) => {
  try {
    // Parse request body
    const body = await req.json()
    console.log('Received body:', body)
    
    let fileUrl: string | null = null
    let fileBuffer: Uint8Array | null = null
    
    // Scenario 1: Email/Webhook flow - file_url is provided (direct Gmail attachment or signed URL)
    if (body.file_url || body.fileUrl) {
      fileUrl = body.file_url || body.fileUrl
      console.log('Using file_url approach:', fileUrl.substring(0, 100))
      
      // Download file from URL
      const response = await fetch(fileUrl)
      if (!response.ok) {
        throw new Error(`Failed to download file from URL: ${response.statusText}`)
      }
      const arrayBuffer = await response.arrayBuffer()
      fileBuffer = new Uint8Array(arrayBuffer)
    } 
    // Scenario 2: Manual upload flow - filename and bucket provided, fetch from Supabase Storage
    else if (body.filename && body.bucket) {
      const filename = body.filename
      const bucket = body.bucket || 'raw_input'
      console.log(`Fetching file from Storage: ${bucket}/${filename}`)
      
      // Initialize Supabase client
      const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
      const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
      
      if (!supabaseUrl || !supabaseServiceKey) {
        throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set')
      }
      
      const supabase = createClient(supabaseUrl, supabaseServiceKey)
      
      // Download file from Supabase Storage
      const { data, error } = await supabase.storage
        .from(bucket)
        .download(filename)
      
      if (error) {
        throw new Error(`Failed to download file from Storage: ${error.message}`)
      }
      
      if (!data) {
        throw new Error('File data is null')
      }
      
      // Convert Blob to Uint8Array
      const arrayBuffer = await data.arrayBuffer()
      fileBuffer = new Uint8Array(arrayBuffer)
      console.log(`Successfully fetched file from Storage: ${filename} (${fileBuffer.length} bytes)`)
    } 
    else {
      throw new Error('Either file_url OR filename+bucket must be provided')
    }
    
    if (!fileBuffer) {
      throw new Error('Could not obtain file data')
    }
    
    // Now you have fileBuffer - use it with Google Document AI for OCR
    // Rest of your OCR processing code...
    // const processedInvoice = await processInvoiceWithOCR(fileBuffer)
    
    return new Response(
      JSON.stringify({ success: true, invoice: processedInvoice }),
      { headers: { 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error in parse-invoice function:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 400,
        headers: { 'Content-Type': 'application/json' } 
      }
    )
  }
})
```

### Belangrijke punten:

1. **Request body lezen**: Gebruik `await req.json()` om de request body te lezen
2. **Parameter check**: Controleer expliciet op `body.file_url` (of variaties daarvan)
3. **Error handling**: Return een proper error response met status code 400

### Debugging:

Als je nog steeds "File URL is required" krijgt, controleer:

1. **Request body**: Log `console.log('Received body:', body)` in je Edge Function
2. **Parameter namen**: Check of de parameter `file_url`, `fileUrl`, of iets anders heet
3. **Request method**: Zorg dat het een POST request is (Supabase functions.invoke gebruikt POST standaard)

## Veiligheid

⚠️ **BELANGRIJK**: 
- Deel de Service Account JSON key **NOOIT** publiekelijk
- Gebruik Supabase Secrets voor het opslaan van credentials
- Rotate keys regelmatig voor extra beveiliging
- Geef Service Accounts alleen de minimale benodigde rechten

