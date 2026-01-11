import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { encode as base64Encode } from "https://deno.land/std@0.168.0/encoding/base64.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Parse request body - exactly like original code but support both formats
    const body = await req.json();
    
    console.log('Received request body keys:', Object.keys(body));
    
    // Check what parameters we received
    const fileUrl = body.file_url || body.fileUrl;
    const filename = body.filename;
    const bucket = body.bucket;
    
    let fileBuffer: ArrayBuffer | null = null;
    let sourceType = '';
    
    // SCENARIO 1: file_url or fileUrl provided (direct URL - email/webhook flow or manual upload with signed URL)
    if (fileUrl) {
      console.log('Using file_url approach, downloading from URL...');
      sourceType = 'file_url';
      
      const fileResponse = await fetch(fileUrl);
      if (!fileResponse.ok) {
        throw new Error(`Failed to fetch PDF from URL: ${fileResponse.status} ${fileResponse.statusText}`);
      }
      
      const fileBlob = await fileResponse.blob();
      fileBuffer = await fileBlob.arrayBuffer();
      console.log(`Successfully downloaded PDF from URL: ${fileBuffer.byteLength} bytes`);
    } 
    // SCENARIO 2: filename + bucket provided (Edge Function fetches from Supabase Storage)
    else if (body.filename && body.bucket) {
      console.log(`Using filename+bucket approach, fetching from Storage: ${body.bucket}/${body.filename}...`);
      sourceType = 'storage';
      
      // Initialize Supabase client with service role key
      const supabaseUrl = Deno.env.get('SUPABASE_URL');
      const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
      
      if (!supabaseUrl || !supabaseServiceKey) {
        throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set as environment variables');
      }
      
      const supabase = createClient(supabaseUrl, supabaseServiceKey);
      
      // Download file from Supabase Storage
      const { data, error } = await supabase.storage
        .from(body.bucket)
        .download(body.filename);
      
      if (error) {
        throw new Error(`Failed to download file from Storage: ${error.message}`);
      }
      
      if (!data) {
        throw new Error('File data is null from Storage');
      }
      
      // Convert Blob to ArrayBuffer
      fileBuffer = await data.arrayBuffer();
      console.log(`Successfully fetched PDF from Storage: ${fileBuffer.byteLength} bytes`);
    } 
    else {
      throw new Error('Either file_url/fileUrl OR filename+bucket must be provided');
    }
    
    if (!fileBuffer || fileBuffer.byteLength === 0) {
      throw new Error('File buffer is empty or invalid');
    }
    
    console.log(`File obtained via ${sourceType}, processing with Document AI...`);
    
    // Continue with existing Document AI processing...
    const processorId = Deno.env.get('PROCESSOR_ID');
    const credentialsJson = Deno.env.get('GOOGLE_CREDENTIALS') || Deno.env.get('GOOGLE_CLOUD_CREDENTIALS');
    
    console.log('Checking Google Cloud credentials...');
    console.log('PROCESSOR_ID:', processorId ? 'SET' : 'MISSING');
    console.log('GOOGLE_CREDENTIALS:', credentialsJson ? 'SET' : 'MISSING');
    
    if (!processorId) {
      throw new Error('PROCESSOR_ID environment variable is missing. Set it in Supabase Dashboard → Edge Functions → parse-invoice → Settings → Secrets');
    }
    
    if (!credentialsJson) {
      throw new Error('GOOGLE_CREDENTIALS (or GOOGLE_CLOUD_CREDENTIALS) environment variable is missing. Set it in Supabase Dashboard → Edge Functions → parse-invoice → Settings → Secrets. It should contain the full JSON Service Account key.');
    }

    // Parse credentials JSON
    let credentials: any;
    try {
      credentials = JSON.parse(credentialsJson);
      console.log('Credentials JSON parsed successfully');
      console.log('Project ID from credentials:', credentials.project_id || 'NOT FOUND');
    } catch (parseError) {
      console.error('Error parsing GOOGLE_CREDENTIALS JSON:', parseError);
      throw new Error(`Invalid GOOGLE_CREDENTIALS format. It must be valid JSON. Error: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`);
    }

    // Get project ID from credentials or environment variable
    const projectId = credentials.project_id || Deno.env.get('GOOGLE_CLOUD_PROJECT_ID');
    
    if (!projectId) {
      console.error('Project ID not found in:', {
        credentialsProjectId: credentials.project_id,
        envProjectId: Deno.env.get('GOOGLE_CLOUD_PROJECT_ID'),
        credentialsKeys: Object.keys(credentials)
      });
      throw new Error('Google Cloud Project ID not found. Either add it to GOOGLE_CLOUD_PROJECT_ID environment variable, or ensure your GOOGLE_CREDENTIALS JSON contains the "project_id" field.');
    }
    
    console.log('Using Project ID:', projectId);
    
    const location = 'eu';
    
    // Convert file buffer to base64
    const base64Content = base64Encode(new Uint8Array(fileBuffer));
    console.log('PDF converted to base64, size:', base64Content.length);

    // Create JWT and get access token
    console.log('Creating JWT for authentication...');
    const jwt = await createJWT(credentials);
    
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: jwt,
      }),
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      console.error('Token error:', errorText);
      throw new Error(`Failed to get access token: ${tokenResponse.status} - ${errorText}`);
    }

    const { access_token } = await tokenResponse.json();
    console.log('Access token obtained successfully');

    // Call Document AI
    const documentAiUrl = `https://${location}-documentai.googleapis.com/v1/projects/${projectId}/locations/${location}/processors/${processorId}:process`;
    console.log('Calling Document AI:', documentAiUrl);
    
    const response = await fetch(documentAiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        rawDocument: {
          content: base64Content,
          mimeType: 'application/pdf',
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Document AI error response:', errorText);
      throw new Error(`Document AI processing failed: ${response.status} - ${errorText}`);
    }

    const result = await response.json();
    const document = result.document;
    
    const entities = document.entities || [];
    const parsedData: any = {
      confidence_score: document.pages?.[0]?.pageNumber || 0,
    };

    // Verzamel ALLE bedrijfsnamen apart
    const companyNames: any = {
      supplier: null,
      merchant: null,
      receiver: null,
    };

    for (const entity of entities) {
      const type = entity.type;
      const mentionText = entity.mentionText || '';
      
      switch (type) {
        case 'supplier_name':
          companyNames.supplier = mentionText;
          break;
        case 'merchant_name':
          companyNames.merchant = mentionText;
          break;
        case 'receiver_name':
          companyNames.receiver = mentionText;
          break;
        case 'invoice_id':
        case 'invoice_number':
          parsedData.invoice_number = mentionText;
          break;
        case 'invoice_date':
          parsedData.invoice_date = mentionText;
          break;
        case 'due_date':
        case 'payment_due_date':
        case 'payment_date':
          parsedData.due_date = mentionText;
          break;
        case 'net_amount':
        case 'subtotal_amount':
          if (!parsedData.net_amount) {
            parsedData.net_amount = parseAmount(mentionText);
          }
          break;
        case 'total_amount':
          parsedData.total_amount = parseAmount(mentionText);
          break;
        case 'vat_amount':
        case 'total_tax_amount':
          parsedData.btw_amount = parseAmount(mentionText);
          break;
      }
    }

    // Bereken BTW percentage en type
    if (parsedData.net_amount && parsedData.total_amount) {
      const calculatedBtw = parsedData.total_amount - parsedData.net_amount;
      const btwPercentage = Math.round((calculatedBtw / parsedData.net_amount) * 100);
      parsedData.btw_percentage = btwPercentage;
      parsedData.btw_amount = calculatedBtw;
      
      if (btwPercentage === 21) {
        parsedData.btw_type = 'BTW_HOOG';
      } else if (btwPercentage === 9) {
        parsedData.btw_type = 'BTW_LAAG';
      } else if (btwPercentage === 0) {
        parsedData.btw_type = 'BTW_VERLEGD';
      }
    }

    const fullText = document.text || '';
    const lowerText = fullText.toLowerCase();
    
    // Helper functie om GTS te detecteren
    const gtsVariants = ['gts', 'afbouw', 'gts afbouw', 'gtsafbouw', 'roelof gootjes'];
    const isGTS = (name: string | null): boolean => {
      if (!name) return false;
      const lower = name.toLowerCase();
      return gtsVariants.some(variant => lower.includes(variant));
    };

    console.log('Company names found:', companyNames);
    console.log('Supplier is GTS?', isGTS(companyNames.supplier));
    console.log('Receiver is GTS?', isGTS(companyNames.receiver));

    // VERBETERDE INKOOP/VERKOOP DETECTIE
    let invoiceType = 'INKOOP'; // default
    
    if (isGTS(companyNames.supplier) || isGTS(companyNames.merchant)) {
      invoiceType = 'VERKOOP';
      console.log('Invoice type determined: VERKOOP (GTS is supplier/merchant)');
    } else if (isGTS(companyNames.receiver)) {
      invoiceType = 'INKOOP';
      console.log('Invoice type determined: INKOOP (GTS is receiver)');
    } else {
      // Fallback naar keyword detectie
      const inkoopKeywords = [
        'betalen aan',
        'te betalen',
        'leverancier',
        'supplier',
        'verschuldigd bedrag',
        'gelieve te betalen',
      ];

      const verkoopKeywords = [
        'uw factuur',
        'your invoice',
        'factuur voor',
        'bedankt voor uw opdracht',
        'graag zien wij uw betaling',
      ];

      const hasInkoopKeyword = inkoopKeywords.some(kw => lowerText.includes(kw));
      const hasVerkoopKeyword = verkoopKeywords.some(kw => lowerText.includes(kw));

      if (hasVerkoopKeyword) {
        invoiceType = 'VERKOOP';
        console.log('Invoice type determined: VERKOOP (keywords)');
      } else if (hasInkoopKeyword) {
        invoiceType = 'INKOOP';
        console.log('Invoice type determined: INKOOP (keywords)');
      }
    }

    parsedData.type = invoiceType;

    // Selecteer de juiste bedrijfsnaam op basis van type
    if (parsedData.type === 'INKOOP') {
      parsedData.company = 
        (!isGTS(companyNames.supplier) ? companyNames.supplier : null) ||
        (!isGTS(companyNames.merchant) ? companyNames.merchant : null) ||
        companyNames.supplier ||
        companyNames.merchant ||
        'ONBEKEND';
    } else {
      parsedData.company = 
        (!isGTS(companyNames.receiver) ? companyNames.receiver : null) ||
        companyNames.receiver ||
        'ONBEKEND';
    }

    console.log('Invoice type:', parsedData.type);
    console.log('Selected company:', parsedData.company);

    // Bereken due date als die ontbreekt
    if (!parsedData.due_date && parsedData.invoice_date) {
      try {
        const invoiceDate = new Date(parsedData.invoice_date);
        if (!isNaN(invoiceDate.getTime())) {
          const dueDate = new Date(invoiceDate);
          dueDate.setDate(dueDate.getDate() + 30);
          parsedData.due_date = dueDate.toISOString().split('T')[0];
        }
      } catch (e) {
        console.log('Could not calculate due date:', e);
      }
    }

    // CATEGORISATIE ALLEEN VOOR INKOOP
    if (parsedData.type === 'VERKOOP') {
      // Bepaal grootboek op basis van BTW percentage/type
      if (parsedData.btw_type === 'BTW_HOOG' || parsedData.btw_percentage === 21) {
        parsedData.ledger_account = '8000';
        parsedData.ledger_description = 'Omzet 21%';
      } else if (parsedData.btw_type === 'BTW_LAAG' || parsedData.btw_percentage === 9) {
        parsedData.ledger_account = '8015';
        parsedData.ledger_description = 'Omzet 9%';
      } else if (parsedData.btw_type === 'BTW_VERLEGD' || parsedData.btw_percentage === 0) {
        parsedData.ledger_account = '8020';
        parsedData.ledger_description = 'Omzet verlegd';
      } else {
        parsedData.ledger_account = '8000';
        parsedData.ledger_description = 'Omzet 21%';
      }
      parsedData.category_matched_by = 'Auto (verkoop)';
      console.log(`VERKOOP invoice: assigned ledger ${parsedData.ledger_account} based on BTW`);
    } else {
      // INKOOP: probeer categorisatie matching
      console.log('Starting categorization matching for INKOOP...');
      
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const supabase = createClient(supabaseUrl, supabaseKey);
      
      const categorization = await matchCategorizationRule(
        supabase,
        parsedData.company || '',
        fullText
      );
      
      if (categorization) {
        parsedData.ledger_account = categorization.ledger_account;
        parsedData.ledger_description = categorization.ledger_description;
        parsedData.category_matched_by = categorization.rule_name;
        console.log('Matched category:', categorization);
      } else {
        parsedData.ledger_account = '4490';
        parsedData.ledger_description = 'Overige algemene kosten';
        parsedData.category_matched_by = 'Default (geen match)';
        console.log('No category match found, using default');
      }
    }

    console.log('Final parsed invoice data:', parsedData);

    return new Response(JSON.stringify(parsedData), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in parse-invoice function:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error',
      details: error instanceof Error ? error.stack : String(error)
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

// Bedrag parsing functie
function parseAmount(text: string): number {
  if (!text) return 0;
  
  let cleaned = text.replace(/[^\d.,-]/g, '');
  
  const dotCount = (cleaned.match(/\./g) || []).length;
  const commaCount = (cleaned.match(/,/g) || []).length;
  
  if (dotCount === 0 && commaCount === 1) {
    const parts = cleaned.split(',');
    if (parts[1] && parts[1].length === 2) {
      cleaned = cleaned.replace(',', '.');
    } else {
      cleaned = cleaned.replace(',', '');
    }
  } else if (dotCount === 1 && commaCount === 0) {
    const parts = cleaned.split('.');
    if (parts[1] && parts[1].length === 2) {
      // Laat staan
    } else {
      cleaned = cleaned.replace('.', '');
    }
  } else if (dotCount > 0 && commaCount > 0) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    
    if (lastComma > lastDot) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (dotCount > 1) {
    cleaned = cleaned.replace(/\./g, '');
  } else if (commaCount > 1) {
    cleaned = cleaned.replace(/,/g, '');
  }
  
  const result = parseFloat(cleaned);
  console.log(`parseAmount: "${text}" → "${cleaned}" → ${result}`);
  return isNaN(result) ? 0 : result;
}

async function matchCategorizationRule(
  supabase: any,
  companyName: string,
  fullText: string
): Promise<{ ledger_account: string; ledger_description: string; rule_name: string } | null> {
  
  const lowerCompany = companyName.toLowerCase();
  const lowerText = fullText.toLowerCase();
  
  const { data: rules, error } = await supabase
    .from('categorization_rules')
    .select('*')
    .eq('active', true)
    .order('priority', { ascending: false });
  
  if (error) {
    console.error('Error fetching categorization rules:', error);
    return null;
  }
  
  console.log(`Checking ${rules.length} categorization rules...`);
  
  for (const rule of rules) {
    let matched = false;
    
    if (rule.match_on === 'company' || rule.match_on === 'both') {
      if (rule.company_pattern) {
        const pattern = rule.company_pattern.toLowerCase();
        
        if (rule.match_type === 'exact') {
          matched = lowerCompany === pattern;
        } else if (rule.match_type === 'contains') {
          matched = lowerCompany.includes(pattern);
        } else if (rule.match_type === 'starts_with') {
          matched = lowerCompany.startsWith(pattern);
        }
        
        if (matched) {
          console.log(`Matched company rule: ${rule.rule_name} (${pattern})`);
          return {
            ledger_account: rule.ledger_account,
            ledger_description: rule.ledger_description,
            rule_name: rule.rule_name
          };
        }
      }
    }
    
    if (!matched && (rule.match_on === 'keywords' || rule.match_on === 'both')) {
      if (rule.keywords) {
        const keywords = rule.keywords.split(',').map((k: string) => k.trim().toLowerCase());
        
        for (const keyword of keywords) {
          if (keyword.length <= 2) {
            console.log(`Skipping short keyword: ${keyword}`);
            continue;
          }
          
          if (lowerText.includes(keyword)) {
            console.log(`Matched keyword rule: ${rule.rule_name} (keyword: ${keyword})`);
            return {
              ledger_account: rule.ledger_account,
              ledger_description: rule.ledger_description,
              rule_name: rule.rule_name
            };
          }
        }
      }
    }
  }
  
  console.log('No categorization rule matched');
  return null;
}

async function createJWT(credentials: any): Promise<string> {
  const header = {
    alg: 'RS256',
    typ: 'JWT',
    kid: credentials.private_key_id,
  };

  const now = Math.floor(Date.now() / 1000);
  const claim = {
    iss: credentials.client_email,
    scope: 'https://www.googleapis.com/auth/cloud-platform',
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedClaim = base64UrlEncode(JSON.stringify(claim));
  const signatureInput = `${encodedHeader}.${encodedClaim}`;

  const privateKey = credentials.private_key;
  const signature = await sign(signatureInput, privateKey);

  return `${signatureInput}.${signature}`;
}

async function sign(data: string, privateKey: string): Promise<string> {
  const pemHeader = '-----BEGIN PRIVATE KEY-----';
  const pemFooter = '-----END PRIVATE KEY-----';
  
  const headerIndex = privateKey.indexOf(pemHeader);
  const footerIndex = privateKey.indexOf(pemFooter);
  
  if (headerIndex === -1 || footerIndex === -1) {
    throw new Error('Invalid private key format');
  }
  
  const pemContents = privateKey
    .substring(headerIndex + pemHeader.length, footerIndex)
    .replace(/\s/g, '');

  const binaryKey = Uint8Array.from(atob(pemContents), c => c.charCodeAt(0));

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    binaryKey,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const encoder = new TextEncoder();
  const signatureBuffer = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    encoder.encode(data)
  );

  return base64UrlEncode(new Uint8Array(signatureBuffer));
}

function base64UrlEncode(data: string | Uint8Array): string {
  let base64: string;
  if (typeof data === 'string') {
    base64 = btoa(data);
  } else {
    base64 = btoa(String.fromCharCode(...data));
  }
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

