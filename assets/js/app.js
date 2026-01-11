// Supabase configuratie wordt geladen vanuit config.js
// config.js wordt NIET gecommit (staat in .gitignore)
// Gebruik config.example.js als template om je eigen config.js te maken

if (typeof SUPABASE_URL === 'undefined' || typeof SUPABASE_ANON_KEY === 'undefined') {
    console.error('Config.js niet geladen! Maak een config.js bestand op basis van config.example.js');
    alert('Fout: Configuratie bestand niet gevonden. Maak assets/js/config.js aan op basis van assets/js/config.example.js');
}

let db;

// Initialize Supabase client
function initSupabase() {
    if (typeof window.supabase === 'undefined') {
        console.error('Supabase library not loaded! Make sure the CDN script is loaded.');
        alert('Fout: Supabase bibliotheek niet geladen. Controleer je internetverbinding en herlaad de pagina.');
        return false;
    }
    try {
        console.log('Initializing Supabase client with URL:', SUPABASE_URL);
        db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        
        if (!db) {
            console.error('Failed to create Supabase client');
            return false;
        }
        
        console.log('Supabase client initialized successfully');
        return true;
    } catch (error) {
        console.error('Error initializing Supabase:', error);
        alert(`Fout bij initialiseren Supabase: ${error.message}`);
        return false;
    }
}

// DOM Elements (will be initialized when DOM is ready)
let loginScreen, dashboard, loginForm, errorMessage, userEmailSpan, logoutBtn, navTabs, tabContents;

// Global data storage
window.invoicesData = [];

// ============================================
// AUTH FUNCTIONS
// ============================================

async function checkAuth() {
    if (!db) {
        console.error('Cannot check auth: db is not initialized');
        showLogin();
        return;
    }
    
    try {
        console.log('Checking authentication...');
        const { data: { session }, error } = await db.auth.getSession();
        if (error) {
            console.error('Auth check error:', error);
            showLogin();
            return;
        }
        if (session && session.user) {
            console.log('User is authenticated:', session.user.email);
            showDashboard(session.user);
        } else {
            console.log('No active session found');
            showLogin();
        }
    } catch (error) {
        console.error('Auth check exception:', error);
        showLogin();
    }
}

function showLogin() {
    if (loginScreen) {
        loginScreen.style.display = 'flex';
    }
    if (dashboard) {
        dashboard.classList.remove('active');
    }
}

function showDashboard(user) {
    if (loginScreen) {
        loginScreen.style.display = 'none';
    }
    if (dashboard) {
        dashboard.classList.add('active');
    }
    if (userEmailSpan && user) {
        userEmailSpan.textContent = user.email;
    }
    loadDashboardData();
    loadFacturen();
}

// Initialize DOM elements
function initDOMElements() {
    loginScreen = document.getElementById('login-screen');
    dashboard = document.getElementById('dashboard');
    loginForm = document.getElementById('login-form');
    errorMessage = document.getElementById('error-message');
    userEmailSpan = document.getElementById('user-email');
    logoutBtn = document.getElementById('logout-btn');
    navTabs = document.querySelectorAll('.nav-tab');
    tabContents = document.querySelectorAll('.tab-content');
    
    // Attach event listeners
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
    
    // Tab navigation
    if (navTabs.length > 0) {
        navTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const tabId = tab.dataset.tab;
                navTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                tabContents.forEach(content => content.classList.add('hidden'));
                const targetTab = document.getElementById(`tab-${tabId}`);
                if (targetTab) {
                    targetTab.classList.remove('hidden');
                }
                
                // Load data when switching to tabs
                if (tabId === 'overzicht') {
                    loadDashboardData();
                } else if (tabId === 'facturen') {
                    loadFacturen();
        } else if (tabId === 'export') {
            initExportButton();
        } else if (tabId === 'transacties') {
            initBankImport(); // Initialize CSV upload functionality
            loadTransacties();
        }
            });
        });
    }
}

// Login form handler
async function handleLogin(e) {
    e.preventDefault();
    
    console.log('handleLogin called');
    
    // Check if db is initialized
    if (!db) {
        console.error('Supabase client not initialized!');
        if (errorMessage) {
            errorMessage.textContent = 'Fout: Supabase client niet geïnitialiseerd. Herlaad de pagina.';
            errorMessage.style.display = 'block';
        }
        return;
    }
    
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const loginBtn = document.getElementById('login-btn');
    
    if (!emailInput || !passwordInput || !loginBtn) {
        console.error('Login form elements not found:', { emailInput, passwordInput, loginBtn });
        alert('Fout: Login formulier elementen niet gevonden. Herlaad de pagina.');
        return;
    }
    
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    
    if (!email || !password) {
        if (errorMessage) {
            errorMessage.textContent = 'Vul zowel e-mailadres als wachtwoord in.';
            errorMessage.style.display = 'block';
        }
        return;
    }
    
    loginBtn.disabled = true;
    loginBtn.textContent = 'Bezig met inloggen...';
    if (errorMessage) {
        errorMessage.style.display = 'none';
        errorMessage.textContent = '';
    }
    
    try {
        console.log('Attempting login for:', email);
        
        // Attempt login - Supabase will validate credentials server-side
        const { data, error } = await db.auth.signInWithPassword({
            email,
            password
        });
        
        // STRICT VALIDATION: Check for error first, and ensure we have valid user data
        if (error) {
            console.error('Login error:', error);
            let errorText = 'Ongeldige inloggegevens. Probeer opnieuw.';
            
            // More specific error messages
            if (error.message && error.message.includes('Invalid login credentials')) {
                errorText = 'Ongeldige e-mail of wachtwoord.';
            } else if (error.message && error.message.includes('Email not confirmed')) {
                errorText = 'E-mailadres niet bevestigd. Check je inbox.';
            } else if (error.message && (error.message.includes('network') || error.message.includes('fetch'))) {
                errorText = 'Netwerkfout. Controleer je internetverbinding.';
            } else if (error.message) {
                errorText = `Fout: ${error.message}`;
            }
            
            if (errorMessage) {
                errorMessage.textContent = errorText;
                errorMessage.style.display = 'block';
            }
            loginBtn.disabled = false;
            loginBtn.textContent = 'Inloggen';
            return; // IMPORTANT: Exit early on error
        }
        
        // Double check: Only proceed if we have valid data AND user AND session
        if (!data) {
            console.error('Login failed: No data returned');
            if (errorMessage) {
                errorMessage.textContent = 'Fout: Geen data ontvangen van server. Probeer opnieuw.';
                errorMessage.style.display = 'block';
            }
            loginBtn.disabled = false;
            loginBtn.textContent = 'Inloggen';
            return;
        }
        
        if (!data.user) {
            console.error('Login failed: No user in data:', data);
            if (errorMessage) {
                errorMessage.textContent = 'Fout: Geen gebruiker data ontvangen. Probeer opnieuw.';
                errorMessage.style.display = 'block';
            }
            loginBtn.disabled = false;
            loginBtn.textContent = 'Inloggen';
            return;
        }
        
        if (!data.session) {
            console.error('Login failed: No session created');
            if (errorMessage) {
                errorMessage.textContent = 'Fout: Geen sessie aangemaakt. Probeer opnieuw.';
                errorMessage.style.display = 'block';
            }
            loginBtn.disabled = false;
            loginBtn.textContent = 'Inloggen';
            return;
        }
        
        // Verify the session is actually valid by checking it again
        const { data: { session: verifiedSession }, error: verifyError } = await db.auth.getSession();
        
        if (verifyError || !verifiedSession || !verifiedSession.user) {
            console.error('Login verification failed:', verifyError);
            if (errorMessage) {
                errorMessage.textContent = 'Fout: Kon sessie niet verifiëren. Probeer opnieuw.';
                errorMessage.style.display = 'block';
            }
            loginBtn.disabled = false;
            loginBtn.textContent = 'Inloggen';
            return;
        }
        
        // All checks passed - successful login
        console.log('Login successful and verified:', data.user.email);
        showDashboard(data.user);
        
    } catch (error) {
        console.error('Login exception:', error);
        if (errorMessage) {
            errorMessage.textContent = `Er is een fout opgetreden: ${error.message || 'Onbekende fout'}. Herlaad de pagina en probeer opnieuw.`;
            errorMessage.style.display = 'block';
        }
        loginBtn.disabled = false;
        loginBtn.textContent = 'Inloggen';
    }
}

// Logout handler
async function handleLogout() {
    await db.auth.signOut();
    showLogin();
}

// ============================================
// TAB NAVIGATION
// ============================================

// Tab navigation is now handled in initDOMElements()

// ============================================
// PERIOD LABEL UPDATES
// ============================================

function updatePeriodLabels(period) {
    let periodText = '';
    
    // Check if period is a quarter
    if (period && period.includes('-Q')) {
        periodText = period.replace('-Q', ' Q'); // "2025-Q4" -> "2025 Q4"
    } else if (period) {
        // Month format: "2025-12" -> "December 2025"
        const monthNames = {
            '01': 'Januari', '02': 'Februari', '03': 'Maart',
            '04': 'April', '05': 'Mei', '06': 'Juni',
            '07': 'Juli', '08': 'Augustus', '09': 'September',
            '10': 'Oktober', '11': 'November', '12': 'December'
        };
        const [year, month] = period.split('-');
        periodText = `${monthNames[month]} ${year}`;
    }
    
    // Update titles
    document.getElementById('stat-uitgaven-title').textContent = `Uitgaven ${periodText}`;
    document.getElementById('stat-inkomsten-title').textContent = `Inkomsten ${periodText}`;
    document.getElementById('btw-saldo-title').textContent = `BTW Saldo ${periodText}`;
}

// ============================================
// DASHBOARD DATA
// ============================================

async function loadDashboardData() {
    try {
        const { data: invoices, error } = await db
            .from('invoices')
            .select('*');
        
        if (error) throw error;
        
        if (!invoices || invoices.length === 0) {
            // Keep defaults at 0
            document.getElementById('stat-inkoop').textContent = '€ 0';
            document.getElementById('stat-inkoop-count').textContent = '0 facturen';
            document.getElementById('stat-verkoop').textContent = '€ 0';
            document.getElementById('stat-verkoop-count').textContent = '0 facturen';
            document.getElementById('stat-uitgaven').textContent = '€ 0';
            document.getElementById('stat-inkomsten').textContent = '€ 0';
            document.getElementById('stat-tematchen').textContent = '0';
            document.getElementById('btw-vorderen').textContent = '€ 0';
            document.getElementById('btw-afdragen').textContent = '€ 0';
            document.getElementById('btw-saldo').textContent = '€ 0';
            
            document.getElementById('recente-facturen').innerHTML = `
                <div class="empty-state">
                    <h3>Geen recente facturen</h3>
                    <p>Er zijn nog geen facturen in het systeem</p>
                </div>
            `;
            return;
        }
        
        // Calculate stats
        const inkoop = invoices.filter(inv => inv.type === 'INKOOP');
        const verkoop = invoices.filter(inv => inv.type === 'VERKOOP');
        const openInkoop = inkoop.filter(inv => !inv.payment_date);
        const openVerkoop = verkoop.filter(inv => !inv.payment_date);
        
        const totalOpenInkoop = openInkoop.reduce((sum, inv) => sum + (parseFloat(inv.amount_total) || 0), 0);
        const totalOpenVerkoop = openVerkoop.reduce((sum, inv) => sum + (parseFloat(inv.amount_total) || 0), 0);
        
        // Update stats
        document.getElementById('stat-inkoop').textContent = '€ ' + totalOpenInkoop.toFixed(2);
        document.getElementById('stat-inkoop-count').textContent = openInkoop.length + ' facturen';
        document.getElementById('stat-verkoop').textContent = '€ ' + totalOpenVerkoop.toFixed(2);
        document.getElementById('stat-verkoop-count').textContent = openVerkoop.length + ' facturen';
        
        // Te matchen (facturen zonder payment_date)
        const teMatchen = invoices.filter(inv => !inv.payment_date).length;
        document.getElementById('stat-tematchen').textContent = teMatchen;
        
        // BTW Berekeningen
        // Check of kwartaal of maand actief is
        const kwartaalSelect = document.getElementById('kwartaal-select');
        const maandSelect = document.getElementById('maand-select');
        const isKwartaal = !kwartaalSelect.classList.contains('hidden');
        const selectedPeriod = isKwartaal ? kwartaalSelect.value : maandSelect.value;
        
        // Update period labels
        updatePeriodLabels(selectedPeriod);
        
        const btwData = calculateBTW(invoices, selectedPeriod);
        
        document.getElementById('btw-vorderen').textContent = '€ ' + btwData.vorderen.toFixed(2);
        document.getElementById('btw-afdragen').textContent = '€ ' + btwData.afdragen.toFixed(2);
        document.getElementById('btw-saldo').textContent = '€ ' + btwData.saldo.toFixed(2);
        
        // Inkomsten & Uitgaven Berekeningen
        const incomeExpenseData = calculateIncomeExpense(invoices, selectedPeriod);
        
        document.getElementById('stat-uitgaven').textContent = '€ ' + incomeExpenseData.uitgaven.toFixed(2);
        document.getElementById('stat-inkomsten').textContent = '€ ' + incomeExpenseData.inkomsten.toFixed(2);
        
        // Show recent invoices
        const recent = invoices.slice(0, 5);
        const recentHTML = `
            <table class="invoices-table">
                <thead>
                    <tr>
                        <th>Datum</th>
                        <th>Bedrijf</th>
                        <th>Bedrag</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    ${recent.map(inv => `
                        <tr>
                            <td>${formatDate(inv.invoice_date)}</td>
                            <td>${inv.company || '-'}</td>
                            <td>€ ${(parseFloat(inv.amount_total) || 0).toFixed(2)}</td>
                            <td>
                                <span class="badge ${inv.payment_date ? 'badge-success' : 'badge-danger'}">
                                    ${inv.payment_date ? 'Betaald' : 'Open'}
                                </span>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        
        document.getElementById('recente-facturen').innerHTML = recentHTML;
        
    } catch (error) {
        console.error('Fout bij laden dashboard:', error);
    }
}

// ============================================
// BTW CALCULATIONS
// ============================================

function calculateBTW(invoices, period = null) {
    let filtered = invoices;
    
    // Filter by period if specified
    if (period) {
        // Check if period is a quarter (format: "2025-Q1")
        if (period.includes('-Q')) {
            const [year, quarter] = period.split('-Q');
            const quarterNum = parseInt(quarter);
            
            // Map quarter to months
            const quarterMonths = {
                1: ['01', '02', '03'],
                2: ['04', '05', '06'],
                3: ['07', '08', '09'],
                4: ['10', '11', '12']
            };
            
            const months = quarterMonths[quarterNum];
            
            filtered = invoices.filter(inv => {
                if (!inv.invoice_date) return false;
                const invoiceMonth = inv.invoice_date.substring(5, 7); // Extract "11" from "2025-11-15"
                const invoiceYear = inv.invoice_date.substring(0, 4);   // Extract "2025"
                return invoiceYear === year && months.includes(invoiceMonth);
            });
        } else {
            // Month format (format: "2025-12")
            filtered = invoices.filter(inv => {
                if (!inv.invoice_date) return false;
                return inv.invoice_date.startsWith(period);
            });
        }
    }
    
    // Calculate BTW te vorderen (INKOOP)
    const inkoopInvoices = filtered.filter(inv => inv.type === 'INKOOP');
    const btwVorderen = inkoopInvoices.reduce((sum, inv) => {
        return sum + (parseFloat(inv.btw_amount) || 0);
    }, 0);
    
    // Calculate BTW af te dragen (VERKOOP)
    const verkoopInvoices = filtered.filter(inv => inv.type === 'VERKOOP');
    const btwAfdragen = verkoopInvoices.reduce((sum, inv) => {
        return sum + (parseFloat(inv.btw_amount) || 0);
    }, 0);
    
    // Calculate BTW saldo (af te dragen - te vorderen)
    const btwSaldo = btwAfdragen - btwVorderen;
    
    return {
        vorderen: btwVorderen,
        afdragen: btwAfdragen,
        saldo: btwSaldo,
        inkoopCount: inkoopInvoices.length,
        verkoopCount: verkoopInvoices.length
    };
}

// ============================================
// INCOME & EXPENSE CALCULATIONS
// ============================================

function calculateIncomeExpense(invoices, period = null) {
    let filtered = invoices;
    
    // Filter by period if specified (same logic as calculateBTW)
    if (period) {
        // Check if period is a quarter (format: "2025-Q1")
        if (period.includes('-Q')) {
            const [year, quarter] = period.split('-Q');
            const quarterNum = parseInt(quarter);
            
            // Map quarter to months
            const quarterMonths = {
                1: ['01', '02', '03'],
                2: ['04', '05', '06'],
                3: ['07', '08', '09'],
                4: ['10', '11', '12']
            };
            
            const months = quarterMonths[quarterNum];
            
            filtered = invoices.filter(inv => {
                if (!inv.invoice_date) return false;
                const invoiceMonth = inv.invoice_date.substring(5, 7);
                const invoiceYear = inv.invoice_date.substring(0, 4);
                return invoiceYear === year && months.includes(invoiceMonth);
            });
        } else {
            // Month format (format: "2025-12")
            filtered = invoices.filter(inv => {
                if (!inv.invoice_date) return false;
                return inv.invoice_date.startsWith(period);
            });
        }
    }
    
    // Calculate uitgaven (INKOOP)
    const inkoopInvoices = filtered.filter(inv => inv.type === 'INKOOP');
    const uitgaven = inkoopInvoices.reduce((sum, inv) => {
        return sum + (parseFloat(inv.amount_total) || 0);
    }, 0);
    
    // Calculate inkomsten (VERKOOP)
    const verkoopInvoices = filtered.filter(inv => inv.type === 'VERKOOP');
    const inkomsten = verkoopInvoices.reduce((sum, inv) => {
        return sum + (parseFloat(inv.amount_total) || 0);
    }, 0);
    
    return {
        uitgaven: uitgaven,
        inkomsten: inkomsten,
        saldo: inkomsten - uitgaven,
        inkoopCount: inkoopInvoices.length,
        verkoopCount: verkoopInvoices.length
    };
}

// Periode selectors
document.getElementById('maand-select').addEventListener('change', (e) => {
    console.log('Maand gewijzigd naar:', e.target.value);
    loadDashboardData();
});

document.getElementById('kwartaal-select').addEventListener('change', (e) => {
    console.log('Kwartaal gewijzigd naar:', e.target.value);
    loadDashboardData();
});

// Periode toggle (Maand/Kwartaal)
document.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        const type = btn.dataset.type;
        const maandSelect = document.getElementById('maand-select');
        const kwartaalSelect = document.getElementById('kwartaal-select');
        
        if (type === 'maand') {
            maandSelect.classList.remove('hidden');
            kwartaalSelect.classList.add('hidden');
        } else {
            maandSelect.classList.add('hidden');
            kwartaalSelect.classList.remove('hidden');
        }
        
        loadDashboardData();
    });
});

// ============================================
// SYNC BUTTON (Gmail Webhook Trigger)
// ============================================

// Initialize facturen delete button
const wisFacturenBtn = document.getElementById('wis-facturen-btn');
if (wisFacturenBtn) {
    wisFacturenBtn.addEventListener('click', wisAlleFacturen);
}

// Initialize batch upload functionality
let selectedFiles = [];
const uploadFacturenBtn = document.getElementById('upload-facturen-btn');
const batchUploadArea = document.getElementById('batch-upload-area');
const batchFileInput = document.getElementById('batch-file-input');
const batchFileUploadBox = document.getElementById('batch-file-upload-box');
const startBatchUploadBtn = document.getElementById('start-batch-upload-btn');
const cancelBatchUploadBtn = document.getElementById('cancel-batch-upload-btn');
const batchUploadStatus = document.getElementById('batch-upload-status');
const batchUploadProgress = document.getElementById('batch-upload-progress');
const batchUploadResults = document.getElementById('batch-upload-results');

if (uploadFacturenBtn) {
    uploadFacturenBtn.addEventListener('click', () => {
        batchUploadArea.style.display = batchUploadArea.style.display === 'none' ? 'block' : 'none';
    });
}

if (batchFileUploadBox) {
    batchFileUploadBox.addEventListener('click', () => {
        batchFileInput.click();
    });
    
    // Drag and drop
    batchFileUploadBox.addEventListener('dragover', (e) => {
        e.preventDefault();
        batchFileUploadBox.style.borderColor = '#0056b3';
        batchFileUploadBox.style.background = '#f0f8ff';
    });
    
    batchFileUploadBox.addEventListener('dragleave', () => {
        batchFileUploadBox.style.borderColor = '#007bff';
        batchFileUploadBox.style.background = 'white';
    });
    
    batchFileUploadBox.addEventListener('drop', (e) => {
        e.preventDefault();
        batchFileUploadBox.style.borderColor = '#007bff';
        batchFileUploadBox.style.background = 'white';
        
        const files = Array.from(e.dataTransfer.files).filter(f => f.type === 'application/pdf');
        handleFileSelection(files);
    });
}

if (batchFileInput) {
    batchFileInput.addEventListener('change', (e) => {
        const files = Array.from(e.target.files).filter(f => f.type === 'application/pdf');
        handleFileSelection(files);
    });
}

function handleFileSelection(files) {
    selectedFiles = files;
    
    if (files.length === 0) {
        alert('Geen PDF bestanden geselecteerd');
        return;
    }
    
    // Update UI
    batchFileUploadBox.innerHTML = `
        <div style="font-size: 48px; margin-bottom: 10px;">✅</div>
        <p style="margin: 0; font-weight: 500;">${files.length} bestand(en) geselecteerd</p>
        <small style="color: #666;">${files.map(f => f.name).join(', ')}</small>
    `;
    
    startBatchUploadBtn.style.display = 'inline-block';
    cancelBatchUploadBtn.style.display = 'inline-block';
    batchUploadStatus.style.display = 'none';
}

if (startBatchUploadBtn) {
    startBatchUploadBtn.addEventListener('click', handleBatchUpload);
}

if (cancelBatchUploadBtn) {
    cancelBatchUploadBtn.addEventListener('click', () => {
        selectedFiles = [];
        batchFileInput.value = '';
        batchFileUploadBox.innerHTML = `
            <div style="font-size: 48px; margin-bottom: 10px;">📄</div>
            <p style="margin: 0; font-weight: 500;">Klik om PDF bestanden te selecteren</p>
            <small style="color: #666;">of sleep meerdere bestanden hierheen</small>
        `;
        startBatchUploadBtn.style.display = 'none';
        cancelBatchUploadBtn.style.display = 'none';
        batchUploadStatus.style.display = 'none';
    });
}

async function handleBatchUpload() {
    if (selectedFiles.length === 0) {
        alert('Geen bestanden geselecteerd');
        return;
    }
    
    startBatchUploadBtn.disabled = true;
    startBatchUploadBtn.textContent = '⏳ Uploaden...';
    cancelBatchUploadBtn.disabled = true;
    batchUploadStatus.style.display = 'block';
    batchUploadProgress.innerHTML = `<div class="loading"><div class="spinner"></div> Uploaden van ${selectedFiles.length} bestand(en)...</div>`;
    batchUploadResults.innerHTML = '';
    
    const results = {
        success: [],
        errors: []
    };
    
    try {
        for (let i = 0; i < selectedFiles.length; i++) {
            const file = selectedFiles[i];
            const fileNum = i + 1;
            
            batchUploadProgress.innerHTML = `
                <div style="margin: 10px 0;">
                    <strong>Bestand ${fileNum} van ${selectedFiles.length}: ${file.name}</strong>
                    <div class="loading" style="margin-top: 5px;"><div class="spinner"></div> Uploaden en verwerken...</div>
                </div>
            `;
            
            try {
                console.log(`\n=== START VERWERKING: ${file.name} ===`);
                
                // STEP 1: Generate unique filename
                const timestamp = Date.now();
                const filename = `${timestamp}_${file.name}`;
                console.log(`STEP 1: Filename gegenereerd: ${filename}`);
                
                // STEP 2: Upload to Supabase Storage (raw_input bucket)
                console.log(`STEP 2: Uploaden naar Supabase Storage (raw_input bucket)...`);
                const { data: uploadData, error: uploadError } = await db.storage
                    .from('raw_input')
                    .upload(filename, file, {
                        contentType: 'application/pdf',
                        upsert: false
                    });
                
                if (uploadError) {
                    console.error(`STEP 2 FAILED:`, uploadError);
                    // Check if it's an RLS policy error
                    if (uploadError.message && uploadError.message.includes('row-level security')) {
                        throw new Error(`Upload fout: RLS policy ontbreekt. Voeg Storage policies toe in Supabase:\n\nGa naar Supabase Dashboard → Storage → Policies\nOf voer de SQL uit uit docs/storage_rls_policies.sql`);
                    }
                    throw new Error(`Upload fout: ${uploadError.message}`);
                }
                console.log(`STEP 2 SUCCESS: Bestand geüpload naar ${uploadData?.path || filename}`);
                
                // STEP 3: Generate signed URL
                console.log(`STEP 3: Genereren signed URL...`);
                let parseData = null;
                let parseError = null;
                let lastAttempt = null;
                
                const { data: urlData, error: urlError } = await db.storage
                    .from('raw_input')
                    .createSignedUrl(filename, 3600); // 1 hour expiry
                
                if (urlError) {
                    console.error(`STEP 3 FAILED: Kon geen signed URL genereren:`, urlError);
                    throw new Error(`Kon geen signed URL genereren: ${urlError.message}`);
                }
                
                if (!urlData || !urlData.signedUrl) {
                    console.error(`STEP 3 FAILED: Geen signed URL in response:`, urlData);
                    throw new Error('Kon geen signed URL genereren voor het geüploade bestand');
                }
                
                const fileUrl = urlData.signedUrl;
                console.log(`STEP 3 SUCCESS: Signed URL gegenereerd (${fileUrl.length} karakters)`);
                console.log(`  URL preview: ${fileUrl.substring(0, 80)}...`);
                
                // STEP 4: Try Approach 1 - Invoke with file_url
                console.log(`STEP 4: Aanroepen Edge Function met file_url...`);
                const requestBody1 = {
                    file_url: fileUrl,
                    filename: filename,
                    bucket: 'raw_input'
                };
                console.log(`  Request body:`, {
                    file_url: `${fileUrl.substring(0, 50)}...`,
                    filename: filename,
                    bucket: 'raw_input'
                });
                
                const result1 = await db.functions.invoke('parse-invoice', {
                    body: requestBody1
                    // Don't set Content-Type header - Supabase handles it automatically
                });
                
                console.log(`STEP 4 Response:`, {
                    hasData: !!result1.data,
                    hasError: !!result1.error,
                    status: result1.status,
                    errorMessage: result1.error?.message,
                    errorStatus: result1.error?.status,
                    dataPreview: result1.data ? JSON.stringify(result1.data).substring(0, 200) : 'null'
                });
                
                parseData = result1.data;
                parseError = result1.error;
                lastAttempt = 'file_url';
                
                // Check if it worked
                if (!parseError && !(parseData && parseData.error)) {
                    console.log(`STEP 4 SUCCESS: Edge Function succesvol met file_url approach`);
                } else {
                    console.warn(`STEP 4 FAILED:`, {
                        error: parseError,
                        dataError: parseData?.error
                    });
                    
                    // STEP 5: Try Approach 2 - Invoke with filename + bucket
                    console.log(`STEP 5: Aanroepen Edge Function met filename + bucket...`);
                    const requestBody2 = {
                        filename: filename,
                        bucket: 'raw_input',
                        file_name: filename,
                        storage_bucket: 'raw_input'
                    };
                    console.log(`  Request body:`, requestBody2);
                    
                    const result2 = await db.functions.invoke('parse-invoice', {
                        body: requestBody2
                        // Don't set Content-Type header - Supabase handles it automatically
                    });
                    
                    console.log(`STEP 5 Response:`, {
                        hasData: !!result2.data,
                        hasError: !!result2.error,
                        status: result2.status,
                        errorMessage: result2.error?.message,
                        errorStatus: result2.error?.status,
                        dataPreview: result2.data ? JSON.stringify(result2.data).substring(0, 200) : 'null'
                    });
                    
                    parseData = result2.data;
                    parseError = result2.error;
                    lastAttempt = 'filename+bucket';
                    
                    if (!parseError && !(parseData && parseData.error)) {
                        console.log(`STEP 5 SUCCESS: Edge Function succesvol met filename+bucket approach`);
                    } else {
                        console.error(`STEP 5 FAILED: Beide approaches gefaald`);
                    }
                }
                
                // STEP 6: Process errors
                if (parseError) {
                    console.error(`STEP 6: ERROR DETECTED:`, {
                        error: parseError,
                        status: parseError.status,
                        message: parseError.message,
                        lastAttempt: lastAttempt
                    });
                    
                    let errorMsg = `Verwerking fout: ${parseError.message || 'Onbekende fout'}`;
                    
                    // Check if it's a 404 (function doesn't exist)
                    if (parseError.status === 404 || parseError.message?.includes('not found') || parseError.message?.includes('404')) {
                        errorMsg = `Edge Function "parse-invoice" bestaat niet of is niet gevonden.\n\nMaak deze aan in Supabase:\n1. Ga naar Edge Functions\n2. Maak een nieuwe function "parse-invoice"\n3. Of controleer of de function naam correct is`;
                    } else if (parseError.message?.includes('File URL is required') || parseError.message?.includes('file_url')) {
                        errorMsg = `Edge Function ontvangt geen file_url parameter.\n\nDit kan betekenen:\n1. De Edge Function code leest de request body niet correct\n   → Controleer of de Edge Function await req.json() gebruikt\n   → Check of de parameter body.file_url heet (niet body.fileUrl)\n\n2. Voeg logging toe in je Edge Function:\n   const body = await req.json();\n   console.log('Received body:', body);\n   console.log('file_url:', body.file_url);\n\n3. Zie docs/edge_function_setup.md voor een code voorbeeld\n\nDe frontend stuurt: { file_url: "...", filename: "${filename}", bucket: "raw_input" }`;
                    } else if (parseError.message?.includes('non-2xx') || parseError.message?.includes('status code')) {
                        errorMsg = `Edge Function gaf een fout terug (Status: ${parseError.status || 'onbekend'}).\n\nMogelijke oorzaken:\n1. Google Cloud credentials ontbreken\n   → Ga naar Supabase Dashboard → Edge Functions → parse-invoice → Settings\n   → Voeg secrets toe: GOOGLE_CLOUD_PROJECT_ID, GOOGLE_CLOUD_CREDENTIALS (JSON)\n\n2. Edge Function logs controleren:\n   → Supabase Dashboard → Edge Functions → parse-invoice → Logs\n   → Zoek naar de meest recente error voor dit bestand\n\n3. Controleer of de function correct is geconfigureerd\n\nZie docs/edge_function_setup.md voor gedetailleerde instructies.\n\nDebug info:\n- Last attempt: ${lastAttempt}\n- Error status: ${parseError.status || 'N/A'}\n- Error message: ${parseError.message || 'N/A'}`;
                    } else if (parseError.status >= 500) {
                        errorMsg = `Server fout in Edge Function (${parseError.status}): ${parseError.message || 'Onbekende server fout'}\n\nControleer de Edge Function logs in Supabase Dashboard → Edge Functions → parse-invoice → Logs`;
                    } else if (parseError.status >= 400) {
                        errorMsg = `Edge Function fout (${parseError.status}): ${parseError.message || 'Onbekende fout'}\n\nControleer de Edge Function configuratie en logs.`;
                    }
                    
                    throw new Error(errorMsg);
                }
                
                // Check if parseData indicates an error
                if (parseData && parseData.error) {
                    console.error(`STEP 6: ERROR IN DATA:`, parseData.error);
                    throw new Error(`Verwerking fout: ${parseData.error}`);
                }
                
                console.log(`=== EINDE VERWERKING: ${file.name} - SUCCESS ===\n`);
                
                // STEP 7: Save invoice to database
                console.log(`STEP 7: Opslaan factuur in database...`);
                let savedInvoice = null;
                
                try {
                    // Prepare invoice data for database
                    // Map Edge Function response to database schema based on actual table structure
                    // REQUIRED fields (NOT NULL): type, company, invoice_number, invoice_date, amount_net, btw_percentage, btw_amount, amount_total, file_path
                    
                    // Calculate values
                    const amountTotal = parseFloat(parseData.total_amount) || 0;
                    const btwAmount = parseFloat(parseData.btw_amount || parseData.vat_amount || 0);
                    // amount_net can come from net_amount, or calculated from total - btw
                    let amountNet = parseFloat(parseData.net_amount) || 0;
                    if (amountNet === 0 && amountTotal > 0) {
                        amountNet = amountTotal - btwAmount;
                    }
                    // Ensure amount_net is not negative
                    if (amountNet < 0) amountNet = 0;
                    
                    // btw_percentage must be integer (NOT NULL)
                    let btwPercentage = 0;
                    if (parseData.btw_percentage) {
                        btwPercentage = Math.round(parseFloat(parseData.btw_percentage));
                    } else if (parseData.vat_rate) {
                        btwPercentage = Math.round(parseFloat(parseData.vat_rate));
                    } else if (amountNet > 0 && btwAmount > 0) {
                        btwPercentage = Math.round((btwAmount / amountNet) * 100);
                    }
                    
                    // Normalize dates
                    const invoiceDate = normalizeDate(parseData.invoice_date);
                    if (!invoiceDate) {
                        throw new Error('invoice_date is verplicht maar kon niet worden geparsed: ' + parseData.invoice_date);
                    }
                    
                    // Build invoice data matching actual database schema
                    const invoiceData = {
                        // REQUIRED fields
                        type: parseData.type || 'INKOOP',
                        company: parseData.company || 'ONBEKEND',
                        invoice_number: parseData.invoice_number || 'ONBEKEND',
                        invoice_date: invoiceDate,
                        amount_net: amountNet,
                        btw_percentage: btwPercentage,
                        btw_amount: btwAmount,
                        amount_total: amountTotal,
                        file_path: filename, // Full path in raw_input bucket
                        
                        // OPTIONAL fields
                        original_filename: file.name, // Original uploaded filename
                        due_date: normalizeDate(parseData.due_date),
                        ledger_account: parseData.ledger_account || null,
                        ledger_description: parseData.ledger_description || null,
                        category_matched_by: parseData.category_matched_by || null,
                        processed_filename: null, // Will be set after renaming if matched with transaction
                        btw_type: parseData.btw_type || null, // BTW_HOOG, BTW_LAAG, BTW_VERLEGD
                        category: parseData.category || null,
                        confidence_score: parseData.confidence_score || null
                        // payment_date will be set via UPDATE if matched with transaction
                    };
                    
                    // Conditionally add payment_date only if we're sure the column exists
                    // For now, we'll add it via UPDATE after insert if matched with transaction
                    
                    console.log('STEP 7: Invoice data to save:', JSON.stringify(invoiceData, null, 2));
                    console.log('STEP 7: Original parseData:', JSON.stringify(parseData, null, 2));
                    
                    // STEP 7a: Check if this is a Vodafone invoice that needs splitting
                    const companyNameLower = (invoiceData.company || '').toLowerCase();
                    const isVodafone = companyNameLower.includes('vodafone') || companyNameLower.includes('vodaphone') || 
                                       companyNameLower.includes('liberteil') || companyNameLower.includes('libetrel');
                    
                    let shouldSplit = false;
                    let splitLines = [];
                    
                    if (isVodafone) {
                        console.log('STEP 7a: Vodafone factuur gedetecteerd - Proberen te splitsen...');
                        splitLines = splitVodafoneInvoice(parseData, invoiceData);
                        if (splitLines && splitLines.length > 1) {
                            shouldSplit = true;
                            console.log(`STEP 7a: Factuur wordt gesplitst in ${splitLines.length} regels:`, splitLines);
                        } else {
                            console.log('STEP 7a: Splitsen niet mogelijk, gebruik standaard factuur opslag');
                        }
                    }
                    
                    // Save main invoice (always needed, even if split)
                    const { data: insertedInvoice, error: saveError } = await db
                        .from('invoices')
                        .insert(invoiceData)
                        .select()
                        .single();
                    
                    if (saveError) {
                        console.error('STEP 7: ERROR bij opslaan factuur:', saveError);
                        console.error('STEP 7: Error details:', {
                            code: saveError.code,
                            message: saveError.message,
                            details: saveError.details,
                            hint: saveError.hint
                        });
                        
                        // Check if it's a duplicate (same invoice_number and company)
                        if (saveError.code === '23505' || saveError.message?.includes('duplicate') || saveError.message?.includes('already exists')) {
                            console.log('STEP 7: Invoice is duplicaat, ophalen bestaande invoice...');
                            // Fetch existing invoice
                            const { data: existingInvoices, error: fetchError } = await db
                                .from('invoices')
                                .select('*')
                                .eq('invoice_number', invoiceData.invoice_number || '')
                                .eq('company', invoiceData.company || '')
                                .limit(1);
                            
                            if (fetchError) {
                                console.error('STEP 7: Error fetching existing invoice:', fetchError);
                                batchUploadResults.innerHTML += `
                                    <div style="padding: 10px; margin: 5px 0; background: #fff3cd; border-radius: 4px; color: #856404;">
                                        ⚠️ ${file.name} - Factuur bestaat al, maar kon niet worden opgehaald: ${fetchError.message}
                                    </div>
                                `;
                                // Continue with next file
                            } else if (existingInvoices && existingInvoices.length > 0) {
                                savedInvoice = existingInvoices[0];
                                console.log('STEP 7: Bestaande invoice gevonden:', savedInvoice.id);
                                // Try matching anyway
                                await autoMatchInvoiceWithTransaction(savedInvoice);
                            } else {
                                console.warn('STEP 7: Duplicate error maar geen bestaande invoice gevonden');
                                batchUploadResults.innerHTML += `
                                    <div style="padding: 10px; margin: 5px 0; background: #fff3cd; border-radius: 4px; color: #856404;">
                                        ⚠️ ${file.name} - Factuur bestaat al (duplicaat), maar kon niet worden opgehaald
                                    </div>
                                `;
                            }
                        } else if (saveError.code === 'PGRST204' || saveError.message?.includes('Could not find') || saveError.message?.includes('column') || saveError.message?.includes('schema cache')) {
                            // Missing column error - provide SQL to add it
                            const missingColumn = saveError.message?.match(/column ['"]([^'"]+)['"]/)?.[1] || 'onbekende kolom';
                            const errorMsg = `Kolom "${missingColumn}" ontbreekt in de invoices tabel.\n\nVoer de SQL uit uit docs/invoices_table_add_columns.sql in Supabase SQL Editor om de ontbrekende kolommen toe te voegen.`;
                            console.error('STEP 7: Missing column:', missingColumn);
                            batchUploadResults.innerHTML += `
                                <div style="padding: 10px; margin: 5px 0; background: #f8d7da; border-radius: 4px; color: #721c24;">
                                    ❌ ${file.name} - Ontbrekende kolom in database<br>
                                    <small>Kolom: "${missingColumn}"</small><br>
                                    <small>Oplossing: Voer docs/invoices_table_add_columns.sql uit in Supabase SQL Editor</small><br>
                                    <small>Fout: ${saveError.message}</small>
                                </div>
                            `;
                            results.errors.push({
                                filename: file.name,
                                error: errorMsg,
                                invoice: parseData
                            });
                        } else if (saveError.code === '42501' || saveError.message?.includes('row-level security') || saveError.message?.includes('permission') || saveError.message?.includes('policy')) {
                            const errorMsg = `RLS policy ontbreekt voor INSERT op invoices tabel. Voer de SQL uit uit docs/invoices_rls_policies.sql`;
                            batchUploadResults.innerHTML += `
                                <div style="padding: 10px; margin: 5px 0; background: #f8d7da; border-radius: 4px; color: #721c24;">
                                    ❌ ${file.name} - ${errorMsg}<br>
                                    <small>Fout: ${saveError.message}</small>
                                </div>
                            `;
                            results.errors.push({
                                filename: file.name,
                                error: errorMsg,
                                invoice: parseData
                            });
                        } else if (saveError.code === '23502' || saveError.message?.includes('null value') || saveError.message?.includes('violates not-null')) {
                            const errorMsg = `Verplicht veld ontbreekt: ${saveError.message}`;
                            batchUploadResults.innerHTML += `
                                <div style="padding: 10px; margin: 5px 0; background: #f8d7da; border-radius: 4px; color: #721c24;">
                                    ❌ ${file.name} - ${errorMsg}<br>
                                    <small>Controleer de database schema en zorg dat alle verplichte velden zijn ingevuld.</small>
                                </div>
                            `;
                            results.errors.push({
                                filename: file.name,
                                error: errorMsg,
                                invoice: parseData
                            });
                        } else {
                            // Other errors - show but continue
                            batchUploadResults.innerHTML += `
                                <div style="padding: 10px; margin: 5px 0; background: #fff3cd; border-radius: 4px; color: #856404;">
                                    ⚠️ ${file.name} - Factuur geparsed maar NIET opgeslagen<br>
                                    <small>Error: ${saveError.message || 'Onbekende fout'} (Code: ${saveError.code || 'N/A'})</small>
                                </div>
                            `;
                            results.errors.push({
                                filename: file.name,
                                error: `Factuur niet opgeslagen: ${saveError.message || 'Onbekende fout'}`,
                                invoice: parseData
                            });
                        }
                    } else {
                        savedInvoice = insertedInvoice;
                        console.log(`STEP 7 SUCCESS: Factuur opgeslagen met ID: ${savedInvoice.id}`);
                        console.log('STEP 7: Saved invoice:', savedInvoice);
                        
                        // STEP 7b: If this is a split invoice, save invoice_lines
                        if (shouldSplit && splitLines && splitLines.length > 1 && savedInvoice) {
                            console.log(`STEP 7b: Opslaan ${splitLines.length} invoice lines voor gesplitste factuur...`);
                            try {
                                const linesToInsert = splitLines.map((line, index) => ({
                                    invoice_id: savedInvoice.id,
                                    ledger_account: line.ledger_account,
                                    ledger_description: line.ledger_description || null,
                                    amount_net: line.amount_net,
                                    btw_amount: line.btw_amount || 0,
                                    btw_percentage: line.btw_percentage || 0,
                                    amount_total: line.amount_total,
                                    line_description: line.line_description || null,
                                    line_number: line.line_number || (index + 1)
                                }));
                                
                                const { data: insertedLines, error: linesError } = await db
                                    .from('invoice_lines')
                                    .insert(linesToInsert)
                                    .select();
                                
                                if (linesError) {
                                    console.error('STEP 7b: Error saving invoice lines:', linesError);
                                    // Check if table doesn't exist yet
                                    if (linesError.code === 'PGRST204' || linesError.message?.includes('Could not find') || linesError.message?.includes('invoice_lines')) {
                                        console.warn('STEP 7b: invoice_lines tabel bestaat nog niet. Voer docs/invoice_lines_table.sql uit in Supabase.');
                                        batchUploadResults.innerHTML += `
                                            <div style="padding: 10px; margin: 5px 0; background: #fff3cd; border-radius: 4px; color: #856404;">
                                                ⚠️ ${file.name} - Factuur opgeslagen, maar invoice_lines tabel ontbreekt.<br>
                                                <small>Voer docs/invoice_lines_table.sql uit in Supabase SQL Editor om splitsing te activeren.</small>
                                            </div>
                                        `;
                                    }
                                } else {
                                    console.log(`STEP 7b SUCCESS: ${insertedLines.length} invoice lines opgeslagen`);
                                    // Update main invoice to indicate it has been split
                                    await db
                                        .from('invoices')
                                        .update({ ledger_account: splitLines[0].ledger_account }) // Set first line as primary
                                        .eq('id', savedInvoice.id);
                                    console.log('STEP 7b: Main invoice updated with primary ledger account');
                                }
                            } catch (linesSaveError) {
                                console.error('STEP 7b: Unexpected error saving invoice lines:', linesSaveError);
                            }
                        }
                        
                        // STEP 8: Automatically match with bank transactions
                        console.log(`STEP 8: Automatisch matchen met banktransacties...`);
                        await autoMatchInvoiceWithTransaction(savedInvoice);
                    }
                    
                } catch (saveError) {
                    // Catch any unexpected errors
                    console.error('STEP 7: UNEXPECTED ERROR:', saveError);
                    batchUploadResults.innerHTML += `
                        <div style="padding: 10px; margin: 5px 0; background: #f8d7da; border-radius: 4px; color: #721c24;">
                            ❌ ${file.name} - Onverwachte fout bij opslaan: ${saveError.message || 'Onbekende fout'}
                        </div>
                    `;
                    results.errors.push({
                        filename: file.name,
                        error: `Onverwachte fout: ${saveError.message || 'Onbekende fout'}`,
                        invoice: parseData
                    });
                }
                
                results.success.push({
                    filename: file.name,
                    invoice: parseData,
                    savedInvoice: savedInvoice
                });
                
                const matchStatus = savedInvoice ? (savedInvoice.payment_date ? ' ✓ Gekoppeld aan transactie' : '') : '';
                batchUploadResults.innerHTML += `
                    <div style="padding: 10px; margin: 5px 0; background: #d4edda; border-radius: 4px; color: #155724;">
                        ✅ ${file.name} - Verwerkt${matchStatus}
                    </div>
                `;
                
            } catch (error) {
                console.error(`Fout bij verwerken van ${file.name}:`, error);
                results.errors.push({
                    filename: file.name,
                    error: error.message
                });
                
                batchUploadResults.innerHTML += `
                    <div style="padding: 10px; margin: 5px 0; background: #f8d7da; border-radius: 4px; color: #721c24;">
                        ❌ ${file.name} - Fout: ${error.message}
                    </div>
                `;
            }
        }
        
        // Final summary
        batchUploadProgress.innerHTML = `
            <div style="padding: 15px; background: ${results.errors.length === 0 ? '#d4edda' : '#fff3cd'}; border-radius: 4px; margin: 10px 0;">
                <strong>Upload voltooid!</strong><br>
                ✅ ${results.success.length} succesvol<br>
                ${results.errors.length > 0 ? `❌ ${results.errors.length} fouten` : ''}
            </div>
        `;
        
        // Reload facturen after a delay
        if (results.success.length > 0) {
            setTimeout(() => {
                loadFacturen();
                loadDashboardData();
            }, 2000);
        }
        
    } catch (error) {
        console.error('Batch upload error:', error);
        batchUploadProgress.innerHTML = `
            <div style="padding: 15px; background: #f8d7da; border-radius: 4px; color: #721c24;">
                ❌ Fout: ${error.message}
            </div>
        `;
    } finally {
        startBatchUploadBtn.disabled = false;
        startBatchUploadBtn.textContent = '🚀 Start Upload';
        cancelBatchUploadBtn.disabled = false;
    }
}

document.getElementById('fetch-emails-btn').addEventListener('click', async () => {
    const btn = document.getElementById('fetch-emails-btn');
    const statusDiv = document.getElementById('fetch-status');
    
    btn.disabled = true;
    btn.textContent = '⏳ Synchroniseren...';
    
    statusDiv.classList.remove('hidden', 'success', 'error');
    statusDiv.classList.add('loading');
    statusDiv.textContent = 'Verbinden met Gmail...';
    
    try {
        // Trigger gmail-webhook Edge Function
        const { data, error } = await db.functions.invoke('gmail-webhook', {
            body: {
                message: {
                    data: btoa(JSON.stringify({
                        emailAddress: 'crediteuren@gtsafbouw.nl',
                        historyId: Date.now()
                    }))
                }
            }
        });
        
        if (error) throw error;
        
        statusDiv.classList.remove('loading');
        statusDiv.classList.add('success');
        statusDiv.innerHTML = `
            ✓ Synchronisatie voltooid!<br>
            <small>${data.messagesProcessed || 0} berichten verwerkt</small>
        `;
        
        // Reload facturen
        setTimeout(() => {
            loadFacturen();
            loadDashboardData();
        }, 1000);
        
    } catch (error) {
        console.error('Sync error:', error);
        statusDiv.classList.remove('loading');
        statusDiv.classList.add('error');
        statusDiv.textContent = '✗ Fout: ' + error.message;
    }
    
    btn.disabled = false;
    btn.textContent = '🔄 Synchroniseer';
    
    // Hide status after 5 seconds
    setTimeout(() => {
        statusDiv.classList.add('hidden');
    }, 5000);
});

// ============================================
// FACTUREN LADEN
// ============================================

async function loadFacturen() {
    const container = document.getElementById('alle-facturen');
    
    container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    
    try {
        const { data, error } = await db
            .from('invoices')
            .select('*')
            .order('invoice_date', { ascending: false });
        
        if (error) throw error;
        
        if (!data || data.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>Geen facturen gevonden</h3>
                    <p>Klik op "Synchroniseer" om nieuwe facturen binnen te halen</p>
                </div>
            `;
            return;
        }
        
        // Store globally
        window.invoicesData = data;
        
        // Filters HTML
        const filterHTML = `
            <div class="filters-row">
                <div class="filter-group">
                    <label>Maand</label>
                    <select id="filter-maand" class="filter-input">
                        <option value="">Alle maanden</option>
                        <option value="2025-12">December 2025</option>
                        <option value="2025-11">November 2025</option>
                        <option value="2025-10">Oktober 2025</option>
                        <option value="2025-09">September 2025</option>
                        <option value="2025-08">Augustus 2025</option>
                    </select>
                </div>
                <div class="filter-group">
                    <label>Type</label>
                    <select id="filter-type" class="filter-input">
                        <option value="">Alle</option>
                        <option value="INKOOP">Inkoop</option>
                        <option value="VERKOOP">Verkoop</option>
                    </select>
                </div>
                <div class="filter-group">
                    <label>Status</label>
                    <select id="filter-status" class="filter-input">
                        <option value="">Alle</option>
                        <option value="betaald">Betaald</option>
                        <option value="open">Openstaand</option>
                    </select>
                </div>
                <div class="filter-group">
                    <label>Zoeken</label>
                    <input type="text" id="filter-search" class="filter-input" placeholder="Bedrijf of factuurnr...">
                </div>
            </div>
        `;
        
        // Table HTML
        const tableHTML = `
            <table class="invoices-table">
                <thead>
                    <tr>
                        <th>Datum</th>
                        <th>Bedrijf</th>
                        <th>Factuurnr</th>
                        <th>Type</th>
                        <th>Bedrag</th>
                        <th>Grootboek</th>
                        <th>Status</th>
                        <th>Acties</th>
                    </tr>
                </thead>
                <tbody id="invoices-tbody">
                    ${renderInvoiceRows(data)}
                </tbody>
            </table>
        `;
        
        container.innerHTML = filterHTML + tableHTML;
        
        // Attach filter events
        document.getElementById('filter-maand').addEventListener('change', () => filterInvoices());
        document.getElementById('filter-type').addEventListener('change', () => filterInvoices());
        document.getElementById('filter-status').addEventListener('change', () => filterInvoices());
        document.getElementById('filter-search').addEventListener('input', () => filterInvoices());
        
    } catch (error) {
        console.error('Fout bij laden facturen:', error);
        container.innerHTML = `
            <div class="empty-state">
                <h3>Fout bij laden</h3>
                <p>${error.message}</p>
            </div>
        `;
    }
}

function renderInvoiceRows(invoices) {
    if (!invoices || invoices.length === 0) {
        return '<tr><td colspan="8" style="text-align: center; padding: 40px; color: var(--text-secondary);">Geen facturen gevonden</td></tr>';
    }
    
    return invoices.map(inv => `
        <tr data-id="${inv.id}">
            <td>${formatDate(inv.invoice_date)}</td>
            <td>${inv.company || '-'}</td>
            <td>${inv.invoice_number || '-'}</td>
            <td>
                <span class="badge ${inv.type === 'INKOOP' ? 'badge-warning' : 'badge-success'}">
                    ${inv.type || 'INKOOP'}
                </span>
            </td>
            <td>€ ${(parseFloat(inv.amount_total) || 0).toFixed(2)}</td>
            <td>
                <select class="ledger-select" data-invoice-id="${inv.id}" onchange="updateLedger('${inv.id}', this.value)">
                    <option value="">-- Kies --</option>
                    <option value="7015" ${inv.ledger_account === '7015' ? 'selected' : ''}>7015 - Inkopen 21%</option>
                    <option value="4205" ${inv.ledger_account === '4205' ? 'selected' : ''}>4205 - Klein materiaal</option>
                    <option value="4310" ${inv.ledger_account === '4310' ? 'selected' : ''}>4310 - Brandstof</option>
                    <option value="4320" ${inv.ledger_account === '4320' ? 'selected' : ''}>4320 - Onderhoud auto</option>
                    <option value="4330" ${inv.ledger_account === '4330' ? 'selected' : ''}>4330 - Verzekering auto</option>
                    <option value="4340" ${inv.ledger_account === '4340' ? 'selected' : ''}>4340 - Wegenbelasting</option>
                    <option value="4410" ${inv.ledger_account === '4410' ? 'selected' : ''}>4410 - Telefoon</option>
                    <option value="4420" ${inv.ledger_account === '4420' ? 'selected' : ''}>4420 - Abonnementen</option>
                    <option value="4470" ${inv.ledger_account === '4470' ? 'selected' : ''}>4470 - Accountant</option>
                    <option value="4520" ${inv.ledger_account === '4520' ? 'selected' : ''}>4520 - Bankkosten</option>
                    <option value="710" ${inv.ledger_account === '710' ? 'selected' : ''}>710 - Privé</option>
                    <option value="900" ${inv.ledger_account === '900' ? 'selected' : ''}>900 - Lease</option>
                    <option value="910" ${inv.ledger_account === '910' ? 'selected' : ''}>910 - Rente lease</option>
                    <option value="4490" ${inv.ledger_account === '4490' ? 'selected' : ''}>4490 - Overig</option>
                    <option value="8000" ${inv.ledger_account === '8000' ? 'selected' : ''}>8000 - Omzet 21%</option>
                    <option value="8015" ${inv.ledger_account === '8015' ? 'selected' : ''}>8015 - Omzet 9%</option>
                    <option value="8020" ${inv.ledger_account === '8020' ? 'selected' : ''}>8020 - Omzet verlegd / BTW Verlegd</option>
                    <option value="8030" ${inv.ledger_account === '8030' ? 'selected' : ''}>8030 - Werk</option>
                    <option value="8040" ${inv.ledger_account === '8040' ? 'selected' : ''}>8040 - Werk BTW Verlegd</option>
                    <option value="8050" ${inv.ledger_account === '8050' ? 'selected' : ''}>8050 - Derden</option>
                </select>
            </td>
            <td>
                <span class="badge ${inv.payment_date ? 'badge-success' : 'badge-danger'}">
                    ${inv.payment_date ? 'Betaald' : 'Open'}
                </span>
            </td>
            <td>
                <div class="actions-dropdown">
                    <button class="actions-dropdown-btn" onclick="toggleActionsDropdown(event, 'invoice-actions-${inv.id}')" title="Acties">
                        ⋮
                    </button>
                    <div class="actions-dropdown-menu" id="invoice-actions-${inv.id}">
                        <button class="actions-dropdown-item" onclick="downloadInvoice('${inv.processed_filename || inv.file_path}'); closeActionsDropdown('invoice-actions-${inv.id}');">
                            📥 Download Factuur
                        </button>
                        <button class="actions-dropdown-item" onclick="deleteSingleInvoice('${inv.id}'); closeActionsDropdown('invoice-actions-${inv.id}');" style="color: #dc3545;">
                            🗑️ Verwijder Factuur
                        </button>
                    </div>
                </div>
            </td>
        </tr>
    `).join('');
}

// ============================================
// HELPER FUNCTIONS
// ============================================

// Split Vodafone invoice into multiple booking lines
// Based on Vodafone factuur structuur:
// - BTW vrij deel (Abonnement/Garant/Eigen risico) → 4410 - Telefoon (0%)
// - BTW 21% deel (Toestel/Services) → 4410 - Telefoon (21%)
// - Lease aflossing (indien aanwezig) → 900 - Lease (0%)
// Returns array of invoice_line objects, or null if splitting is not possible/needed
function splitVodafoneInvoice(parseData, invoiceData) {
    const companyNameLower = (invoiceData.company || '').toLowerCase();
    const isVodafone = companyNameLower.includes('vodafone') || companyNameLower.includes('vodaphone') || 
                       companyNameLower.includes('liberteil') || companyNameLower.includes('libetrel') ||
                       companyNameLower.includes('vodafone libertel');
    
    if (!isVodafone) {
        return null; // Not a Vodafone invoice
    }
    
    console.log('STEP 7a: Splitting Vodafone invoice...');
    console.log('STEP 7a: ParseData:', parseData);
    console.log('STEP 7a: InvoiceData:', invoiceData);
    
    const totalAmount = parseFloat(invoiceData.amount_total) || 0;
    const totalBtw = parseFloat(invoiceData.btw_amount) || 0;
    const totalNet = parseFloat(invoiceData.amount_net) || 0;
    
    if (totalAmount <= 0) {
        console.log('STEP 7a: Totaal bedrag is 0, kan niet splitsen');
        return null;
    }
    
    const lines = [];
    let lineNumber = 1;
    
    // Check if we have detailed breakdown from Edge Function
    // If Edge Function provides btw_vrij_amount and btw_21_amount, use those
    if (parseData.btw_vrij_amount !== undefined && parseData.btw_21_amount !== undefined) {
        console.log('STEP 7a: Gebruik gedetailleerde BTW breakdown uit Edge Function');
        const btwVrijAmount = parseFloat(parseData.btw_vrij_amount) || 0;
        const btw21Excl = parseFloat(parseData.btw_21_amount) || 0;
        const btw21Btw = parseFloat(parseData.btw_21_btw_amount) || (btw21Excl * 0.21);
        const btw21Total = btw21Excl + btw21Btw;
        
        if (btwVrijAmount > 0.01) {
            lines.push({
                ledger_account: '4410',
                ledger_description: 'Telefoon',
                amount_net: btwVrijAmount,
                btw_amount: 0,
                btw_percentage: 0,
                amount_total: btwVrijAmount,
                line_description: 'Abonnement/Garant/Eigen risico BTW vrij',
                line_number: lineNumber++
            });
        }
        
        if (btw21Excl > 0.01) {
            lines.push({
                ledger_account: '4410',
                ledger_description: 'Telefoon',
                amount_net: btw21Excl,
                btw_amount: btw21Btw,
                btw_percentage: 21,
                amount_total: btw21Total,
                line_description: 'Toestel/Services BTW 21%',
                line_number: lineNumber++
            });
        }
    }
    // Method 2: Smart split based on BTW calculation
    else if (totalBtw > 0 && totalNet > 0) {
        console.log('STEP 7a: Bereken splitsing op basis van BTW');
        // BTW 21%: Calculate amount excl BTW from BTW amount
        // If BTW is 21%, then: excl = BTW / 0.21
        const btw21Excl = Math.round((totalBtw / 0.21) * 100) / 100; // Round to 2 decimals
        const btw21Total = btw21Excl + totalBtw;
        const btwVrijAmount = Math.round((totalAmount - btw21Total) * 100) / 100; // Round to 2 decimals
        
        console.log(`STEP 7a: Berekening: Totaal=${totalAmount}, BTW=${totalBtw}, BTW21Excl=${btw21Excl}, BTW21Total=${btw21Total}, BTWVrij=${btwVrijAmount}`);
        
        // Verify totals match (within 0.01 rounding tolerance)
        const calculatedTotal = btwVrijAmount + btw21Total;
        if (Math.abs(calculatedTotal - totalAmount) > 0.02) {
            console.warn(`STEP 7a: Totaal komt niet overeen! Berekend: ${calculatedTotal}, Verwacht: ${totalAmount}. Aanpassen...`);
            // Adjust BTW vrij to match total exactly
            const adjustedBtwVrij = totalAmount - btw21Total;
            if (adjustedBtwVrij > 0) {
                // Use adjusted amount
                if (adjustedBtwVrij > 0.01) {
                    lines.push({
                        ledger_account: '4410',
                        ledger_description: 'Telefoon',
                        amount_net: adjustedBtwVrij,
                        btw_amount: 0,
                        btw_percentage: 0,
                        amount_total: adjustedBtwVrij,
                        line_description: 'Abonnement/Garant/Eigen risico BTW vrij',
                        line_number: lineNumber++
                    });
                }
                
                if (btw21Excl > 0.01) {
                    lines.push({
                        ledger_account: '4410',
                        ledger_description: 'Telefoon',
                        amount_net: btw21Excl,
                        btw_amount: totalBtw,
                        btw_percentage: 21,
                        amount_total: btw21Total,
                        line_description: 'Toestel/Services BTW 21%',
                        line_number: lineNumber++
                    });
                }
            }
        } else {
            // Totals match, use calculated amounts
            if (btwVrijAmount > 0.01) {
                lines.push({
                    ledger_account: '4410',
                    ledger_description: 'Telefoon',
                    amount_net: btwVrijAmount,
                    btw_amount: 0,
                    btw_percentage: 0,
                    amount_total: btwVrijAmount,
                    line_description: 'Abonnement/Garant/Eigen risico BTW vrij',
                    line_number: lineNumber++
                });
            }
            
            if (btw21Excl > 0.01) {
                lines.push({
                    ledger_account: '4410',
                    ledger_description: 'Telefoon',
                    amount_net: btw21Excl,
                    btw_amount: totalBtw,
                    btw_percentage: 21,
                    amount_total: btw21Total,
                    line_description: 'Toestel/Services BTW 21%',
                    line_number: lineNumber++
                });
            }
        }
    }
    // Method 3: No BTW - might be all BTW vrij or needs manual review
    else if (totalAmount > 0 && totalBtw === 0) {
        console.log('STEP 7a: Geen BTW gedetecteerd, allemaal BTW vrij');
        lines.push({
            ledger_account: '4410',
            ledger_description: 'Telefoon',
            amount_net: totalAmount,
            btw_amount: 0,
            btw_percentage: 0,
            amount_total: totalAmount,
            line_description: 'Abonnement BTW vrij',
            line_number: lineNumber++
        });
    }
    
    // TODO: Check for lease component in parseData.full_text or parseData.lease_amount
    // If lease is detected, add separate line with ledger_account 900
    
    // Only return lines if we have multiple lines to split
    // If only one line, return null so normal invoice storage is used
    if (lines.length > 1) {
        // Verify totals
        const linesTotal = lines.reduce((sum, line) => sum + parseFloat(line.amount_total || 0), 0);
        console.log(`STEP 7a: Factuur gesplitst in ${lines.length} regels, totaal regels: €${linesTotal.toFixed(2)}, origineel: €${totalAmount.toFixed(2)}`);
        
        if (Math.abs(linesTotal - totalAmount) <= 0.02) {
            console.log(`STEP 7a: ✓ Totaal klopt! (verschil: ${Math.abs(linesTotal - totalAmount).toFixed(2)})`);
            return lines;
        } else {
            console.warn(`STEP 7a: ⚠️ Totaal komt niet overeen! Verschil: €${Math.abs(linesTotal - totalAmount).toFixed(2)}. Gebruik standaard opslag.`);
            return null; // Don't split if totals don't match
        }
    } else if (lines.length === 1) {
        // Single line - don't create invoice_lines, just use standard invoice storage
        // Update invoiceData.ledger_account directly (it's passed by reference)
        console.log('STEP 7a: Slechts 1 regel, gebruik standaard factuur opslag met ledger_account');
        if (invoiceData) {
            invoiceData.ledger_account = lines[0].ledger_account;
            invoiceData.ledger_description = lines[0].ledger_description;
        }
        return null;
    }
    
    console.log('STEP 7a: Geen splitsing mogelijk - geen geldige regels');
    return null;
}

// Normalize date to YYYY-MM-DD format for PostgreSQL
// Handles various input formats: DD-MM-YYYY, MM/DD/YYYY, YYYY-MM-DD, Dutch text dates (e.g., "17 oktober 2025"), etc.
function normalizeDate(dateStr) {
    if (!dateStr) return null;
    
    // Trim whitespace
    dateStr = String(dateStr).trim();
    
    // If already in YYYY-MM-DD format, return as is
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return dateStr;
    }
    
    // Format: Dutch text date (e.g., "17 oktober 2025", "1 januari 2024", "31 december 2023")
    const dutchMonthMap = {
        'januari': '01', 'january': '01',
        'februari': '02', 'february': '02',
        'maart': '03', 'march': '03',
        'april': '04',
        'mei': '05', 'may': '05',
        'juni': '06', 'june': '06',
        'juli': '07', 'july': '07',
        'augustus': '08', 'august': '08',
        'september': '09',
        'oktober': '10', 'october': '10',
        'november': '11',
        'december': '12'
    };
    
    // Try to match Dutch date format: "DD [month name] YYYY" or "D [month name] YYYY"
    const dutchDateMatch = dateStr.match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/i);
    if (dutchDateMatch) {
        const day = parseInt(dutchDateMatch[1]);
        const monthName = dutchDateMatch[2].toLowerCase();
        const year = dutchDateMatch[3];
        
        const month = dutchMonthMap[monthName];
        if (month) {
            // Validate day
            if (day < 1 || day > 31) {
                console.warn('Invalid day in Dutch date:', dateStr, 'Day:', day);
                return null;
            }
            
            // Additional validation: check if date is valid (e.g., not 31 februari)
            const date = new Date(`${year}-${month}-${String(day).padStart(2, '0')}`);
            if (date.getFullYear() === parseInt(year) && 
                date.getMonth() + 1 === parseInt(month) && 
                date.getDate() === day) {
                return `${year}-${month}-${String(day).padStart(2, '0')}`;
            } else {
                console.warn('Invalid Dutch date (date validation failed):', dateStr);
                return null;
            }
        } else {
            console.warn('Unknown Dutch month name in date:', dateStr, 'Month:', monthName);
        }
    }
    
    // Format: DD-MM-YYYY or DD/MM/YYYY (European format - most common)
    // Check if first part > 12, then it's definitely DD-MM-YYYY
    const match1 = dateStr.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/);
    if (match1) {
        const part1 = parseInt(match1[1]);
        const part2 = parseInt(match1[2]);
        const year = match1[3];
        
        let day, month;
        
        // If first part > 12, it's definitely the day (DD-MM-YYYY)
        if (part1 > 12) {
            day = String(part1).padStart(2, '0');
            month = String(part2).padStart(2, '0');
        } 
        // If second part > 12, it's MM-DD-YYYY (US format)
        else if (part2 > 12) {
            month = String(part1).padStart(2, '0');
            day = String(part2).padStart(2, '0');
        }
        // If both <= 12, assume DD-MM-YYYY (European format)
        else {
            day = String(part1).padStart(2, '0');
            month = String(part2).padStart(2, '0');
        }
        
        // Validate date
        if (parseInt(month) < 1 || parseInt(month) > 12) {
            console.warn('Invalid month in date:', dateStr);
            return null;
        }
        if (parseInt(day) < 1 || parseInt(day) > 31) {
            console.warn('Invalid day in date:', dateStr);
            return null;
        }
        
        return `${year}-${month}-${day}`;
    }
    
    // Try JavaScript Date parsing as fallback (may work for some formats)
    try {
        const date = new Date(dateStr);
        if (!isNaN(date.getTime())) {
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            
            // Additional validation: check if parsed date matches input (to avoid incorrect parsing)
            // This is important for dates like "17 oktober 2025" which might parse incorrectly
            const parsedYear = year;
            const parsedMonth = month;
            const parsedDay = day;
            
            // If we parsed a date that seems reasonable (not 1970 or far future), return it
            if (parsedYear >= 2000 && parsedYear <= 2100) {
                return `${parsedYear}-${parsedMonth}-${parsedDay}`;
            }
        }
    } catch (e) {
        console.warn('Could not parse date with Date constructor:', dateStr, e);
    }
    
    // If all parsing fails, return null
    console.warn('Could not normalize date format:', dateStr);
    return null;
}

function formatDate(dateStr) {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleDateString('nl-NL', { 
        day: '2-digit', 
        month: 'short', 
        year: 'numeric' 
    });
}

function filterInvoices() {
    const maand = document.getElementById('filter-maand').value;
    const type = document.getElementById('filter-type').value;
    const status = document.getElementById('filter-status').value;
    const search = document.getElementById('filter-search').value.toLowerCase();
    
    let filtered = window.invoicesData;
    
    // Filter maand
    if (maand) {
        filtered = filtered.filter(inv => inv.invoice_date && inv.invoice_date.startsWith(maand));
    }
    
    // Filter type
    if (type) {
        filtered = filtered.filter(inv => inv.type === type);
    }
    
    // Filter status
    if (status === 'betaald') {
        filtered = filtered.filter(inv => inv.payment_date);
    } else if (status === 'open') {
        filtered = filtered.filter(inv => !inv.payment_date);
    }
    
    // Filter search
    if (search) {
        filtered = filtered.filter(inv => 
            (inv.company && inv.company.toLowerCase().includes(search)) ||
            (inv.invoice_number && inv.invoice_number.toLowerCase().includes(search))
        );
    }
    
    document.getElementById('invoices-tbody').innerHTML = renderInvoiceRows(filtered);
}

// Function to delete a single invoice
async function deleteSingleInvoice(invoiceId) {
    // Clean up ID if it's a string with quotes
    if (typeof invoiceId === 'string') {
        invoiceId = invoiceId.replace(/'/g, '');
    }
    
    // Confirmation
    const bevestig = confirm('⚠️ WAARSCHUWING: Je gaat deze factuur permanent verwijderen!\n\nDit kan niet ongedaan worden gemaakt.\n\nKlik op "Annuleren" om te stoppen, of "OK" om door te gaan.');
    
    if (!bevestig) {
        return;
    }
    
    try {
        // Delete the invoice
        const { error } = await db
            .from('invoices')
            .delete()
            .eq('id', invoiceId);
        
        if (error) {
            throw error;
        }
        
        // Also clear any invoice links from bank_transactions
        try {
            await db
                .from('bank_transactions')
                .update({ invoice_id: null })
                .eq('invoice_id', invoiceId);
        } catch (linkError) {
            console.warn('Kon invoice link niet verwijderen uit transacties (niet kritiek):', linkError);
        }
        
        alert('✓ Factuur succesvol verwijderd!');
        
        // Reload invoices list and dashboard
        loadFacturen();
        loadDashboardData();
        
    } catch (error) {
        console.error('Fout bij verwijderen factuur:', error);
        alert('❌ Fout bij verwijderen: ' + (error.message || 'Onbekende fout'));
    }
}

// ============================================
// GROOTBOEK UPDATE
// ============================================

async function updateLedger(invoiceId, newLedger) {
    if (!newLedger) return;
    
    try {
        const { error } = await db
            .from('invoices')
            .update({ ledger_account: newLedger })
            .eq('id', invoiceId);
        
        if (error) throw error;
        
        console.log('Grootboek bijgewerkt naar:', newLedger);
        
        // Update local data
        const invoice = window.invoicesData.find(inv => inv.id === invoiceId);
        if (invoice) {
            invoice.ledger_account = newLedger;
        }
        
        // Show success message
        const statusDiv = document.getElementById('fetch-status');
        statusDiv.classList.remove('hidden', 'error', 'loading');
        statusDiv.classList.add('success');
        statusDiv.textContent = '✓ Grootboek bijgewerkt';
        
        setTimeout(() => {
            statusDiv.classList.add('hidden');
        }, 2000);
        
    } catch (error) {
        console.error('Fout bij updaten grootboek:', error);
        alert('Fout bij opslaan: ' + error.message);
    }
}

// ============================================
// DOWNLOAD INVOICE
// ============================================

async function downloadInvoice(filename) {
    if (!filename) {
        alert('Geen bestand beschikbaar');
        return;
    }
    
    try {
        const { data, error } = await db.storage
            .from('processed_output')
            .download(filename);
        
        if (error) throw error;
        
        // Create download link
        const url = window.URL.createObjectURL(data);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
    } catch (error) {
        console.error('Download error:', error);
        alert('Fout bij downloaden: ' + error.message);
    }
}

// ============================================
// EXPORT FUNCTIONS
// ============================================

// Attach export button event listener when DOM is ready
function initExportButton() {
    const exportBtn = document.getElementById('export-btn');
    if (exportBtn && !exportBtn.hasAttribute('data-listener-attached')) {
        exportBtn.setAttribute('data-listener-attached', 'true');
        exportBtn.addEventListener('click', handleExport);
    }
}

async function handleExport() {
    const btn = document.getElementById('export-btn');
    const statusDiv = document.getElementById('export-status');
    const previewDiv = document.getElementById('export-preview');
    const statsDiv = document.getElementById('export-stats');
    
    const selectedQuarter = document.getElementById('export-kwartaal').value;
    
    btn.disabled = true;
    btn.textContent = '⏳ Export wordt voorbereid...';
    
    statusDiv.classList.remove('hidden', 'success', 'error');
    statusDiv.classList.add('loading');
    statusDiv.textContent = 'Facturen ophalen...';
    previewDiv.style.display = 'none';
    
    try {
        // Get invoices for selected quarter
        const invoices = await getInvoicesForQuarter(selectedQuarter);
        
        if (!invoices || invoices.length === 0) {
            statusDiv.classList.remove('loading');
            statusDiv.classList.add('error');
            statusDiv.textContent = 'Geen facturen gevonden voor dit kwartaal';
            btn.disabled = false;
            btn.textContent = '📦 Exporteer Kwartaal';
            return;
        }
        
        statusDiv.textContent = `Excel bestand genereren (${invoices.length} facturen)...`;
        
        // Generate Excel
        const excelBlob = await generateExcelExport(invoices, selectedQuarter);
        
        statusDiv.textContent = 'PDFs ophalen en ZIP bestand maken...';
        
        // Download PDFs and create ZIP
        const zipBlob = await createExportZip(invoices, excelBlob, selectedQuarter);
        
        // Download ZIP
        const zipFilename = `GTS_Kwartaal_${selectedQuarter}_${new Date().toISOString().split('T')[0]}.zip`;
        downloadBlob(zipBlob, zipFilename);
        
        // Show success with PDF count
        const zipInfo = await getZipInfo(zipBlob);
        statusDiv.classList.remove('loading');
        statusDiv.classList.add('success');
        statusDiv.textContent = `✓ Export voltooid! ${invoices.length} facturen, ${zipInfo.pdfCount || 0} PDFs geëxporteerd.`;
        
        // Show preview stats
        const inkoopCount = invoices.filter(inv => inv.type === 'INKOOP').length;
        const verkoopCount = invoices.filter(inv => inv.type === 'VERKOOP').length;
        const totalInkoop = invoices.filter(inv => inv.type === 'INKOOP')
            .reduce((sum, inv) => sum + (parseFloat(inv.amount_total) || 0), 0);
        const totalVerkoop = invoices.filter(inv => inv.type === 'VERKOOP')
            .reduce((sum, inv) => sum + (parseFloat(inv.amount_total) || 0), 0);
        
        statsDiv.innerHTML = `
            <div class="export-stat-row">
                <span>Totaal facturen:</span>
                <strong>${invoices.length}</strong>
            </div>
            <div class="export-stat-row">
                <span>Inkoop:</span>
                <strong>${inkoopCount} facturen (€ ${totalInkoop.toFixed(2)})</strong>
            </div>
            <div class="export-stat-row">
                <span>Verkoop:</span>
                <strong>${verkoopCount} facturen (€ ${totalVerkoop.toFixed(2)})</strong>
            </div>
        `;
        previewDiv.style.display = 'block';
        
    } catch (error) {
        console.error('Export error:', error);
        statusDiv.classList.remove('loading');
        statusDiv.classList.add('error');
        statusDiv.textContent = '✗ Fout bij exporteren: ' + error.message;
    }
    
    btn.disabled = false;
    btn.textContent = '📦 Exporteer Kwartaal';
}

async function getInvoicesForQuarter(quarter) {
    const [year, quarterNum] = quarter.split('-Q');
    const q = parseInt(quarterNum);
    
    const quarterMonths = {
        1: ['01', '02', '03'],
        2: ['04', '05', '06'],
        3: ['07', '08', '09'],
        4: ['10', '11', '12']
    };
    
    const months = quarterMonths[q];
    
    const { data, error } = await db
        .from('invoices')
        .select('*')
        .order('invoice_date', { ascending: true });
    
    if (error) throw error;
    
    // Filter by quarter
    const filtered = data.filter(inv => {
        if (!inv.invoice_date) return false;
        const invoiceMonth = inv.invoice_date.substring(5, 7);
        const invoiceYear = inv.invoice_date.substring(0, 4);
        return invoiceYear === year && months.includes(invoiceMonth);
    });
    
    return filtered;
}

async function generateExcelExport(invoices, quarter) {
    // Prepare data for Excel
    const excelData = invoices.map(inv => ({
        'Datum': inv.invoice_date || '',
        'Bedrijf': inv.company || '',
        'Factuurnummer': inv.invoice_number || '',
        'Type': inv.type || 'INKOOP',
        'Bedrag excl. BTW': (parseFloat(inv.amount_total) - parseFloat(inv.btw_amount || 0)).toFixed(2),
        'BTW %': inv.btw_percentage || '',
        'BTW Bedrag': (parseFloat(inv.btw_amount) || 0).toFixed(2),
        'Bedrag incl. BTW': (parseFloat(inv.amount_total) || 0).toFixed(2),
        'Grootboek': inv.ledger_account || '',
        'Vervaldatum': inv.due_date || '',
        'Betaaldatum': inv.payment_date || '',
        'Status': inv.payment_date ? 'Betaald' : 'Open',
        'Bestandsnaam': inv.processed_filename || inv.file_path || ''
    }));
    
    // Create workbook
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(excelData);
    
    // Set column widths
    const colWidths = [
        { wch: 12 }, // Datum
        { wch: 25 }, // Bedrijf
        { wch: 15 }, // Factuurnummer
        { wch: 10 }, // Type
        { wch: 15 }, // Bedrag excl. BTW
        { wch: 10 }, // BTW %
        { wch: 12 }, // BTW Bedrag
        { wch: 15 }, // Bedrag incl. BTW
        { wch: 12 }, // Grootboek
        { wch: 12 }, // Vervaldatum
        { wch: 12 }, // Betaaldatum
        { wch: 10 }, // Status
        { wch: 40 }  // Bestandsnaam
    ];
    ws['!cols'] = colWidths;
    
    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Facturen');
    
    // Generate Excel file
    const excelBuffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    return new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

async function createExportZip(invoices, excelBlob, quarter) {
    const zip = new JSZip();
    
    // Add Excel file
    zip.file(`Facturen_${quarter}.xlsx`, excelBlob);
    
    // First, try to list files in storage to see what's available
    const statusDiv = document.getElementById('export-status');
    statusDiv.textContent = 'Controleren welke bestanden beschikbaar zijn...';
    
    let availableFiles = [];
    try {
        const { data: fileList, error: listError } = await db.storage
            .from('processed_output')
            .list('', { limit: 1000, sortBy: { column: 'name', order: 'asc' } });
        
        if (!listError && fileList) {
            availableFiles = fileList.map(f => f.name);
            console.log(`Gevonden ${availableFiles.length} bestanden in storage bucket`);
            console.log('Eerste 5 bestanden:', availableFiles.slice(0, 5));
        } else {
            console.warn('Kon bestandenlijst niet ophalen:', listError);
        }
    } catch (listErr) {
        console.warn('Fout bij ophalen bestandenlijst:', listErr);
    }
    
    // Download and add each PDF directly to Bonnen/ folder
    let successCount = 0;
    let errorCount = 0;
    const errors = [];
    
    for (let i = 0; i < invoices.length; i++) {
        const inv = invoices[i];
        let filename = inv.processed_filename || inv.file_path;
        
        // Update status for every file
        statusDiv.textContent = `PDFs ophalen... ${i + 1}/${invoices.length} (${successCount} succesvol, ${errorCount} fouten)`;
        
        if (!filename) {
            console.warn(`Geen bestandsnaam voor factuur ${inv.id} (${inv.company || 'onbekend'})`);
            errors.push(`Factuur ${inv.id}: Geen bestandsnaam`);
            errorCount++;
            continue;
        }
        
        // Clean filename - remove any path prefixes
        filename = filename.replace(/^.*\//, ''); // Remove path if present
        
        // Check if file exists in available files list
        if (availableFiles.length > 0) {
            const fileExists = availableFiles.includes(filename);
            if (!fileExists) {
                console.warn(`  ⚠ Bestand niet gevonden in storage: ${filename}`);
                // Try to find similar filename
                const similar = availableFiles.find(f => f.includes(filename.split('_')[0]) || filename.includes(f.split('_')[0]));
                if (similar) {
                    console.log(`  → Mogelijk alternatief gevonden: ${similar}`);
                    filename = similar;
                }
            }
        }
        
        try {
            console.log(`[${i + 1}/${invoices.length}] Downloaden PDF: ${filename}`);
            
            let data, error;
            
            // Try multiple methods to get the file
            let downloadSuccess = false;
            
            // Method 1: Try direct download first
            try {
                console.log(`  → Methode 1: Direct download...`);
                const downloadAttempt = await db.storage
                    .from('processed_output')
                    .download(filename);
                
                if (downloadAttempt.error) {
                    console.error(`  → Direct download error:`, downloadAttempt.error);
                    console.error(`  → Error code:`, downloadAttempt.error.statusCode);
                    console.error(`  → Error message:`, downloadAttempt.error.message);
                    console.error(`  → Full error:`, JSON.stringify(downloadAttempt.error, null, 2));
                } else if (downloadAttempt.data) {
                    data = downloadAttempt.data;
                    error = null;
                    downloadSuccess = true;
                    console.log(`  → ✓ Direct download succesvol (${data.size || 'unknown'} bytes)`);
                }
            } catch (directError) {
                console.error(`  → Direct download exception:`, directError);
            }
            
            // Method 2: Try signed URL if direct download failed
            if (!downloadSuccess) {
                try {
                    console.log(`  → Methode 2: Signed URL proberen...`);
                    const { data: urlData, error: urlError } = await db.storage
                        .from('processed_output')
                        .createSignedUrl(filename, 300);
                    
                    if (urlError) {
                        console.error(`  → Signed URL error:`, urlError);
                        console.error(`  → Error details:`, JSON.stringify(urlError, null, 2));
                    } else if (urlData?.signedUrl) {
                        console.log(`  → Signed URL ontvangen, fetching...`);
                        const response = await fetch(urlData.signedUrl);
                        if (response.ok) {
                            data = await response.blob();
                            error = null;
                            downloadSuccess = true;
                            console.log(`  → ✓ PDF gedownload via signed URL (${data.size} bytes)`);
                        } else {
                            console.error(`  → Fetch failed: HTTP ${response.status} ${response.statusText}`);
                            const errorText = await response.text();
                            console.error(`  → Response:`, errorText.substring(0, 200));
                        }
                    } else {
                        console.error(`  → Geen signed URL in response:`, urlData);
                    }
                } catch (urlError) {
                    console.error(`  → Signed URL exception:`, urlError);
                }
            }
            
            // Method 3: Try public URL (if bucket is public)
            if (!downloadSuccess) {
                try {
                    console.log(`  → Methode 3: Public URL proberen...`);
                    const { data: publicUrlData } = await db.storage
                        .from('processed_output')
                        .getPublicUrl(filename);
                    
                    if (publicUrlData?.publicUrl) {
                        console.log(`  → Public URL: ${publicUrlData.publicUrl.substring(0, 80)}...`);
                        const response = await fetch(publicUrlData.publicUrl);
                        if (response.ok) {
                            data = await response.blob();
                            error = null;
                            downloadSuccess = true;
                            console.log(`  → ✓ PDF gedownload via public URL (${data.size} bytes)`);
                        } else {
                            console.error(`  → Public URL fetch failed: HTTP ${response.status}`);
                        }
                    }
                } catch (publicError) {
                    console.error(`  → Public URL exception:`, publicError);
                }
            }
            
            // If all methods failed, set error
            if (!downloadSuccess) {
                error = { 
                    message: 'Alle download methodes mislukt (direct, signed URL, public URL)',
                    filename: filename
                };
            }
            
            if (error) {
                console.error(`Fout bij downloaden ${filename}:`, error);
                // Try to extract error message from error object
                let errorMsg = 'Download fout';
                if (error.message) {
                    errorMsg = error.message;
                } else if (error.statusCode) {
                    errorMsg = `HTTP ${error.statusCode}`;
                } else if (typeof error === 'string') {
                    errorMsg = error;
                } else {
                    // Try to stringify
                    try {
                        errorMsg = JSON.stringify(error);
                    } catch (e) {
                        errorMsg = 'Onbekende fout';
                    }
                }
                console.error(`  → Error message: ${errorMsg}`);
                errors.push(`${filename}: ${errorMsg}`);
                errorCount++;
                continue;
            }
            
            if (!data) {
                console.error(`Geen data ontvangen voor ${filename}`);
                errors.push(`${filename}: Geen data ontvangen`);
                errorCount++;
                continue;
            }
            
            // Convert data to ArrayBuffer for JSZip
            let arrayBuffer;
            if (data instanceof Blob) {
                arrayBuffer = await data.arrayBuffer();
                console.log(`  → Data is Blob, geconverteerd: ${arrayBuffer.byteLength} bytes`);
            } else if (data instanceof ArrayBuffer) {
                arrayBuffer = data;
                console.log(`  → Data is al ArrayBuffer: ${arrayBuffer.byteLength} bytes`);
            } else {
                console.log(`  → Data type: ${typeof data}, constructor: ${data?.constructor?.name}`);
                const blob = new Blob([data], { type: 'application/pdf' });
                arrayBuffer = await blob.arrayBuffer();
                console.log(`  → Data geconverteerd via Blob: ${arrayBuffer.byteLength} bytes`);
            }
            
            // Verify we have data
            if (!arrayBuffer || arrayBuffer.byteLength === 0) {
                console.error(`  ✗ Lege data voor ${filename}`);
                errors.push(`${filename}: Leeg bestand`);
                errorCount++;
                continue;
            }
            
            // Add to ZIP using full path - this is the key fix!
            const filePathInZip = `Bonnen/${filename}`;
            zip.file(filePathInZip, arrayBuffer);
            
            // Immediately verify file was added
            const addedFile = zip.file(filePathInZip);
            if (addedFile) {
                successCount++;
                console.log(`  ✓ PDF toegevoegd aan ZIP: ${filePathInZip} (${arrayBuffer.byteLength} bytes)`);
            } else {
                console.error(`  ✗ Bestand NIET toegevoegd aan ZIP: ${filePathInZip}`);
                errors.push(`${filename}: Kon niet toevoegen aan ZIP`);
                errorCount++;
            }
            
            // Small delay to avoid rate limiting (except for last file)
            if (i < invoices.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 200));
            }
            
        } catch (error) {
            console.error(`Fout bij verwerken ${filename}:`, error);
            errors.push(`${filename}: ${error.message || 'Onbekende fout'}`);
            errorCount++;
        }
    }
    
    // Log results
    console.log(`PDF Export samenvatting: ${successCount} succesvol, ${errorCount} fouten`);
    if (errors.length > 0) {
        console.warn('Export fouten:', errors);
    }
    
    // Verify ZIP contents before generating
    const allFiles = Object.keys(zip.files);
    const pdfFiles = allFiles.filter(f => f.includes('Bonnen/') && f.endsWith('.pdf'));
    console.log(`ZIP bevat ${allFiles.length} bestanden totaal`);
    console.log(`ZIP bevat ${pdfFiles.length} PDF bestanden in Bonnen folder`);
    console.log('PDF bestanden in ZIP:', pdfFiles);
    
    if (pdfFiles.length === 0 && successCount > 0) {
        console.error('WAARSCHUWING: PDFs zijn toegevoegd maar niet gevonden in ZIP!');
        console.log('Alle bestanden in ZIP:', allFiles);
    }
    
    // Update final status
    statusDiv.textContent = `ZIP bestand genereren... (${successCount} PDFs toegevoegd, ${pdfFiles.length} gevonden in ZIP)`;
    
    // Generate ZIP
    const zipBlob = await zip.generateAsync({ 
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 }
    });
    
    console.log(`ZIP gegenereerd: ${zipBlob.size} bytes`);
    
    return zipBlob;
}

function downloadBlob(blob, filename) {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
}

// Helper to get ZIP info (for debugging)
async function getZipInfo(zipBlob) {
    try {
        const zip = await JSZip.loadAsync(zipBlob);
        const files = Object.keys(zip.files);
        const pdfFiles = files.filter(f => f.endsWith('.pdf') && f.includes('Bonnen/'));
        return {
            totalFiles: files.length,
            pdfCount: pdfFiles.length
        };
    } catch (error) {
        console.error('Error reading ZIP info:', error);
        return { totalFiles: 0, pdfCount: 0 };
    }
}

// ============================================
// BANK IMPORT FUNCTIONS
// ============================================

// PIN code for deleting transactions (security)
const DELETE_TRANSACTIONS_PIN = '0000';

function initBankImport() {
    const fileInput = document.getElementById('csv-file-input');
    const uploadBtn = document.getElementById('upload-csv-btn');
    
    if (!fileInput || !uploadBtn) return;
    
    // Click button to trigger file input
    uploadBtn.addEventListener('click', () => fileInput.click());
    
    // File input change
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleCSVUpload(e.target.files[0]);
            // Reset file input so same file can be selected again
            e.target.value = '';
        }
    });
    
    // Confirm matches button
    const confirmBtn = document.getElementById('confirm-matches-btn');
    if (confirmBtn) {
        confirmBtn.addEventListener('click', confirmMatches);
    }
}

async function handleCSVUpload(file) {
    const statusDiv = document.getElementById('bank-import-status');
    const previewDiv = document.getElementById('bank-matches-preview');
    const matchesList = document.getElementById('matches-list');
    
    statusDiv.classList.remove('hidden', 'success', 'error');
    statusDiv.classList.add('loading');
    statusDiv.textContent = 'CSV bestand lezen...';
    previewDiv.style.display = 'none';
    
    try {
        const text = await file.text();
        const transactions = parseCSV(text);
        
        if (transactions.length === 0) {
            throw new Error('Geen transacties gevonden in CSV bestand');
        }
        
        statusDiv.textContent = `Transacties opslaan... (${transactions.length} transacties)`;
        
        // Save transactions to database
        try {
            const saveResult = await saveTransactionsToDatabase(transactions, file.name);
            
            if (saveResult.saved === 0 && saveResult.duplicates > 0) {
                statusDiv.textContent = `Alle transacties bestaan al (${saveResult.duplicates} duplicaten overgeslagen). Matchen met facturen...`;
            } else {
                statusDiv.textContent = `✓ ${saveResult.saved} nieuwe transacties opgeslagen${saveResult.duplicates > 0 ? `, ${saveResult.duplicates} duplicaten overgeslagen` : ''}. Matchen met facturen...`;
            }
        } catch (saveError) {
            // If table doesn't exist, show helpful message but continue
            if (saveError.message.includes('bank_transactions tabel bestaat niet')) {
                console.warn('Transactions table not found, continuing without saving');
                statusDiv.textContent = `Transacties matchen met facturen... (${transactions.length} transacties)`;
            } else {
                throw saveError;
            }
        }
        
        // Get all invoices (we'll filter unpaid ones client-side)
        const { data: allInvoices, error: invError } = await db
            .from('invoices')
            .select('*')
            .order('invoice_date', { ascending: false });
        
        if (invError) {
            // If error is about missing column, show helpful message
            if (invError.code === '42703' || invError.message.includes('does not exist')) {
                throw new Error('De kolom "payment_date" ontbreekt in de database. Voeg deze kolom toe aan de invoices tabel in Supabase.');
            }
            throw invError;
        }
        
        // Filter unpaid invoices (those without payment_date or with empty payment_date)
        // If payment_date column doesn't exist, all invoices are considered unpaid
        const invoices = (allInvoices || []).filter(inv => {
            // Check if payment_date property exists and is empty/null
            return !inv.hasOwnProperty('payment_date') || !inv.payment_date || inv.payment_date === null || inv.payment_date === '';
        });
        
        // Match transactions with invoices
        const matches = matchTransactionsWithInvoices(transactions, invoices || []);
        
        statusDiv.classList.remove('loading');
        
        if (matches.length === 0) {
            statusDiv.classList.add('error');
            statusDiv.textContent = 'Geen matches gevonden. Controleer of de bedragen en bedrijfsnamen overeenkomen.';
        } else {
            statusDiv.classList.add('success');
            statusDiv.textContent = `✓ ${matches.length} match(es) gevonden!`;
            
            // Show matches preview
            displayMatches(matches);
            previewDiv.style.display = 'block';
            
            // Store matches globally
            window.bankMatches = matches;
        }
        
    } catch (error) {
        console.error('CSV import error:', error);
        statusDiv.classList.remove('loading');
        statusDiv.classList.add('error');
        statusDiv.textContent = 'Fout bij importeren: ' + error.message;
    }
}

function parseCSV(csvText) {
    const lines = csvText.split('\n').filter(line => line.trim());
    if (lines.length < 2) return [];
    
    // Parse CSV line (handle quoted values properly)
    const headers = parseCSVLine(lines[0]);
    const headerMap = {};
    headers.forEach((header, index) => {
        const cleanHeader = header.trim().replace(/"/g, '').toLowerCase();
        headerMap[cleanHeader] = index;
    });
    
    console.log('CSV Headers gevonden:', headers);
    console.log('Header map:', headerMap);
    console.log('Eerste data regel (eerste 300 chars):', lines[1]?.substring(0, 300));
    
    // Print alle beschikbare headers voor debugging
    console.log('Alle beschikbare headers:', Object.keys(headerMap).sort());
    
    const transactions = [];
    
    for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        if (!line.trim()) continue;
        
        // Parse CSV line (handle quoted values)
        const values = parseCSVLine(line);
        
        if (values.length < headers.length) {
            console.warn(`Regel ${i + 1} heeft te weinig kolommen: ${values.length} vs ${headers.length}`);
            continue;
        }
        
        // Extract values using header map - probeer alle mogelijke variaties
        const getValue = (possibleKeys) => {
            // Als array van keys gegeven, probeer ze allemaal
            if (Array.isArray(possibleKeys)) {
                for (const key of possibleKeys) {
                    const idx = headerMap[key];
                    if (idx !== undefined && values[idx]) {
                        const value = values[idx]?.trim().replace(/"/g, '');
                        if (value) return value;
                    }
                }
                return '';
            }
            // Single key
            const idx = headerMap[possibleKeys];
            if (idx === undefined) return '';
            return values[idx]?.trim().replace(/"/g, '') || '';
        };
        
        // Gebruik alle mogelijke header variaties voor elke kolom
        const dateStr = getValue(['datum', 'date', 'boekingsdatum', 'boekdatum', 'valutadatum', 'transactiedatum']);
        const amountStr = getValue(['bedrag', 'amount', 'transactiebedrag', 'saldo na mutatie', 'bedrag (eur)']);
        const name = getValue(['naam tegenpartij', 'tegenpartij', 'naam', 'name', 'omschrijving', 'beschrijving', 'tegenpartij naam']);
        const code = getValue(['code', 'mutatiesoort', 'type', 'soort']);
        const tegenrekeningIban = getValue(['tegenrekening', 'tegenrekening iban', 'tegenrekeningnummer', 'tegenrekening nummer', 'tegenpartij iban', 'tegenpartij rekening']);
        const bic = getValue(['bic', 'bic code', 'swift', 'swift code']);
        
        // Combine all description/omschrijving fields - probeer verschillende nummeringen
        const descriptionParts = [];
        for (let j = 1; j <= 10; j++) {
            const desc = getValue([`omschrijving-${j}`, `omschrijving ${j}`, `beschrijving-${j}`, `beschrijving ${j}`, `omschrijving${j}`]);
            if (desc) descriptionParts.push(desc);
        }
        const description = descriptionParts.join(' ');
        
        // Debug logging for first few rows
        if (i <= 3) {
            console.log(`Regel ${i + 1} - Geëxtraheerde waarden:`, {
                dateStr,
                amountStr,
                name,
                code,
                tegenrekeningIban,
                bic,
                description,
                'Alle waarden': values.slice(0, 10) // Eerste 10 kolommen
            });
        }
        
        // Extract company name from description (e.g., "EasyPark" from "Id 8900109641020049, EasyPark B.V., Re Nr. 4161937926007")
        let extractedCompany = name;
        if (description) {
            // Try to find company name in description (look for patterns like "EasyPark B.V." or "EasyPark")
            const companyMatch = description.match(/([A-Z][a-zA-Z0-9\s&]+(?:B\.V\.|BV|NV|Ltd|Inc|GmbH)?)/);
            if (companyMatch && !extractedCompany) {
                extractedCompany = companyMatch[1].trim();
            }
        }
        
        // Check if this is DSG Diensten B.V. (or variations)
        const isDSGDiensten = extractedCompany && (
            extractedCompany.toLowerCase().includes('dsg') && 
            extractedCompany.toLowerCase().includes('diensten')
        ) || (name && (
            name.toLowerCase().includes('dsg') && 
            name.toLowerCase().includes('diensten')
        ));
        
        // Helper function to filter invoice numbers for DSG Diensten
        // Excludes customer numbers (5-digit numbers), dates, and amounts
        function filterDSGInvoiceNumbers(numbers, sourceText = '') {
            if (!isDSGDiensten || numbers.length <= 1) {
                return numbers;
            }
            
            // For DSG Diensten: filter out customer numbers, dates, and amounts
            const filtered = numbers.filter(num => {
                const numValue = parseFloat(num);
                const numLength = num.length;
                
                // Exclude 5-digit numbers (customer numbers like 67222)
                if (numLength === 5) {
                    return false;
                }
                
                // Exclude dates (patterns like 10.10.2025, 10-10-2025, etc.)
                // Check if the number appears in a date-like context in the source text
                if (sourceText) {
                    const datePatterns = [
                        new RegExp(`\\b${num}\\.\\d{1,2}\\.\\d{4}\\b`), // 10.10.2025
                        new RegExp(`\\b\\d{1,2}\\.${num}\\.\\d{4}\\b`), // 10.10.2025 (middle)
                        new RegExp(`\\b\\d{1,2}\\.\\d{1,2}\\.${num}\\b`), // 10.10.2025 (year)
                        new RegExp(`\\b${num}-\\d{1,2}-\\d{4}\\b`), // 10-10-2025
                        new RegExp(`\\b\\d{1,2}-${num}-\\d{4}\\b`), // 10-10-2025 (middle)
                        new RegExp(`\\b\\d{1,2}-\\d{1,2}-${num}\\b`), // 10-10-2025 (year)
                    ];
                    
                    if (datePatterns.some(pattern => pattern.test(sourceText))) {
                        return false;
                    }
                }
                
                // Exclude amounts (numbers that appear near EUR, €, or decimal patterns)
                if (sourceText) {
                    const amountPatterns = [
                        new RegExp(`\\b${num}\\s*EUR\\b`, 'i'),
                        new RegExp(`\\b${num}\\s*€\\b`),
                        new RegExp(`\\b${num}\\.\\d{2}\\b`), // 69.68
                        new RegExp(`\\b\\d+\\.${num}\\b`), // 69.68 (decimal part)
                    ];
                    
                    if (amountPatterns.some(pattern => pattern.test(sourceText))) {
                        return false;
                    }
                }
                
                // Exclude very short numbers (1-2 digits) as they're likely dates or amounts
                if (numLength <= 2) {
                    return false;
                }
                
                return true;
            });
            
            // If we have filtered numbers, prefer longer ones (invoice numbers are usually 6-9 digits)
            if (filtered.length > 0) {
                // Sort by length (longest first), then by value
                filtered.sort((a, b) => {
                    if (b.length !== a.length) return b.length - a.length;
                    return parseFloat(b) - parseFloat(a);
                });
                return filtered;
            }
            
            // If nothing filtered, return original (but still exclude 5-digit numbers)
            return numbers.filter(num => num.length !== 5);
        }
        
        // Extract invoice number - FIRST check individual omschrijving fields, THEN description
        // This is important because Omschrijving-1 often contains ONLY the invoice number
        let factuurnummer = '';
        
        // FIRST: Check individual omschrijving fields (Omschrijving-1, Omschrijving-2, etc.)
        // These often contain just the invoice number(s) - can be multiple separated by /, , or "en"
        for (let j = 1; j <= 10; j++) {
            const omschrijvingField = getValue([`omschrijving-${j}`, `omschrijving ${j}`, `beschrijving-${j}`, `beschrijving ${j}`, `omschrijving${j}`]);
            if (omschrijvingField) {
                const trimmedField = omschrijvingField.trim();
                
                // Check if the field contains multiple values (separated by commas, slashes, etc.)
                // This handles cases like "67222, 10.10.2025, 025503630, 69.68 EUR" or "202508147062"
                // Extract all numbers from the field (accept up to 15 digits for long invoice numbers)
                const allNumbers = trimmedField.match(/\b([0-9]{1,15})\b/g);
                if (allNumbers && allNumbers.length > 1) {
                    // Validate all numbers are reasonable invoice numbers
                    // Accept numbers up to 15 digits (for long invoice numbers like 202508147062)
                    let validNumbers = allNumbers.filter(num => {
                        const numValue = parseFloat(num);
                        const numLength = num.length;
                        // Exclude years (2023, 2024, 2025) but allow longer numbers
                        return numValue > 0 && numLength <= 15 && 
                               numValue !== 2025 && numValue !== 2024 && numValue !== 2023;
                    });
                    // Apply DSG Diensten filter if applicable (pass source text for context)
                    validNumbers = filterDSGInvoiceNumbers(validNumbers, trimmedField);
                    if (validNumbers.length > 0) {
                        // For DSG Diensten, prefer the longest number (invoice number)
                        // For others, join with " / "
                        if (isDSGDiensten && validNumbers.length > 1) {
                            factuurnummer = validNumbers[0]; // Take the longest (already sorted)
                        } else {
                            factuurnummer = validNumbers.join(' / ');
                        }
                        break;
                    }
                }
                
                // Check if the field contains multiple invoice numbers (separated by /, , or "en")
                // Pattern: numbers separated by /, comma, space, or "en"
                // Accept up to 15 digits for long invoice numbers
                const multipleNumbersMatch = trimmedField.match(/^([0-9]{2,15}(?:\s*[\/,]\s*[0-9]{2,15})+)$/);
                if (multipleNumbersMatch && !factuurnummer) {
                    // Extract all numbers from the field
                    const allNumbers2 = trimmedField.match(/\b([0-9]{2,10})\b/g);
                    if (allNumbers2 && allNumbers2.length > 0) {
                        // Validate all numbers are reasonable invoice numbers
                        // Accept numbers up to 15 digits
                        let validNumbers = allNumbers2.filter(num => {
                            const numValue = parseFloat(num);
                            const numLength = num.length;
                            return numValue > 0 && numLength <= 15 && 
                                   numValue !== 2025 && numValue !== 2024 && numValue !== 2023;
                        });
                        // Apply DSG Diensten filter if applicable
                        validNumbers = filterDSGInvoiceNumbers(validNumbers, trimmedField);
                        if (validNumbers.length > 0) {
                            // Join with " / " to preserve the separator style
                            factuurnummer = validNumbers.join(' / ');
                            break;
                        }
                    }
                }
                
                // Check if the field contains only a single number (likely invoice number)
                // Accept 2-15 digits (including short numbers like "65" and long ones like "202508147062")
                const onlyNumberMatch = trimmedField.match(/^([0-9]{2,15})$/);
                if (onlyNumberMatch) {
                    const num = onlyNumberMatch[1];
                    const numValue = parseFloat(num);
                    const numLength = num.length;
                    // Validate it's a reasonable invoice number (accept up to 15 digits)
                    if (numValue > 0 && numLength <= 15 && 
                        numValue !== 2025 && numValue !== 2024 && numValue !== 2023) {
                        factuurnummer = num;
                        break;
                    }
                }
                
                // Also check for patterns in the field (Factuur: 12345, etc.)
                // Accept 2-15 digits (including short numbers and long invoice numbers)
                const fieldMatch = omschrijvingField.match(/Factuur[:\s]+([0-9]+(?:\s*[\/,]\s*[0-9]+)*)/i) ||
                                 omschrijvingField.match(/Factuurnr[.:\s]+([0-9]+(?:\s*[\/,]\s*[0-9]+)*)/i) ||
                                 omschrijvingField.match(/\b([0-9]{2,15}(?:\s*[\/,]\s*[0-9]{2,15})*)\b/);
                if (fieldMatch) {
                    const matchStr = fieldMatch[1];
                    // Extract all numbers from the match (accept up to 15 digits)
                    const allNumbers = matchStr.match(/\b([0-9]{2,15})\b/g);
                    if (allNumbers && allNumbers.length > 0) {
                        let validNumbers = allNumbers.filter(num => {
                            const numValue = parseFloat(num);
                            const numLength = num.length;
                            // Accept numbers up to 15 digits
                            return numValue > 0 && numLength <= 15 && 
                                   numValue !== 2025 && numValue !== 2024 && numValue !== 2023;
                        });
                        // Apply DSG Diensten filter if applicable
                        validNumbers = filterDSGInvoiceNumbers(validNumbers, omschrijvingField);
                        if (validNumbers.length > 0) {
                            // For DSG Diensten, prefer the longest number (invoice number)
                            if (isDSGDiensten && validNumbers.length > 1) {
                                factuurnummer = validNumbers[0]; // Take the longest (already sorted)
                            } else {
                                factuurnummer = validNumbers.length > 1 ? validNumbers.join(' / ') : validNumbers[0];
                            }
                            break;
                        }
                    }
                }
            }
        }
        
        // SECOND: If not found in individual fields, check the combined description
        if (!factuurnummer && description) {
            // First check for multiple invoice numbers (separated by /, , or "en")
            // Pattern: "025495930/ 025499435" or "12345, 67890" or "12345 en 67890"
            const multipleFactuurMatch = 
                description.match(/Factuur[:\s]+([0-9]+(?:\s*[\/,]\s*[0-9]+)+)/i) ||
                description.match(/Factuurnr[.:\s]+([0-9]+(?:\s*[\/,]\s*[0-9]+)+)/i) ||
                description.match(/Factuurnummer[.:\s]+([0-9]+(?:\s*[\/,]\s*[0-9]+)+)/i) ||
                description.match(/Re\s*Nr\.?\s*([0-9]+(?:\s*[\/,]\s*[0-9]+)+)/i) ||
                description.match(/\b([0-9]{4,15}(?:\s*[\/,]\s*[0-9]{4,15})+)\b/);
            
            if (multipleFactuurMatch) {
                const matchStr = multipleFactuurMatch[1];
                // Extract all numbers from the match (accept up to 15 digits)
                const allNumbers = matchStr.match(/\b([0-9]{2,15})\b/g);
                if (allNumbers && allNumbers.length > 0) {
                    let validNumbers = allNumbers.filter(num => {
                        const numValue = parseFloat(num);
                        return numValue > 0 && numValue < 100000000 && 
                               numValue !== 2025 && numValue !== 2024 && numValue !== 2023;
                    });
                    // Apply DSG Diensten filter if applicable
                    validNumbers = filterDSGInvoiceNumbers(validNumbers, description);
                    if (validNumbers.length > 0) {
                        // For DSG Diensten, prefer the longest number (invoice number)
                        if (isDSGDiensten && validNumbers.length > 1) {
                            factuurnummer = validNumbers[0]; // Take the longest (already sorted)
                        } else {
                            factuurnummer = validNumbers.join(' / ');
                        }
                    }
                }
            }
            
            // If no multiple numbers found, try single number patterns
            if (!factuurnummer) {
                // Patronen om te proberen (in volgorde van voorkeur):
                // 1. "Factuur: 2025062" of "Factuur 2025062" of "Factuurnr: 2025062"
                // 2. "Re Nr. 4161937926007" of "Re Nr 4161937926007"
                // 3. "Invoice #12345" of "Invoice 12345"
                // 4. "Nr. 12345" of "Nr 12345"
                // 5. "Factuurnr 12345" of "Factuurnummer 12345"
                // Try to match patterns like "Factuur: 67222 / 10" or "Factuur: 12345" or "202508147062"
                const factuurMatch = 
                    description.match(/Factuur[:\s]+([0-9]+(?:\s*[\/,]\s*[0-9]+)*)/i) ||
                    description.match(/Factuurnr[.:\s]+([0-9]+(?:\s*[\/,]\s*[0-9]+)*)/i) ||
                    description.match(/Factuurnummer[.:\s]+([0-9]+(?:\s*[\/,]\s*[0-9]+)*)/i) ||
                    description.match(/Re\s*Nr\.?\s*([0-9]+(?:\s*[\/,]\s*[0-9]+)*)/i) ||
                    description.match(/Invoice\s*[#:]?\s*([0-9]+(?:\s*[\/,]\s*[0-9]+)*)/i) ||
                    description.match(/\bNr\.?\s*([0-9]+(?:\s*[\/,]\s*[0-9]+)*)/i) ||
                    description.match(/Fact\.?\s*([0-9]+(?:\s*[\/,]\s*[0-9]+)*)/i) ||
                    description.match(/Ref\.?\s*([0-9]+(?:\s*[\/,]\s*[0-9]+)*)/i) ||
                    description.match(/Referentie[:\s]+([0-9]+(?:\s*[\/,]\s*[0-9]+)*)/i);
                
                if (factuurMatch) {
                    const matchStr = factuurMatch[1];
                    // Extract all numbers from the match (accept up to 15 digits)
                    const allNumbers = matchStr.match(/\b([0-9]{2,15})\b/g);
                    if (allNumbers && allNumbers.length > 0) {
                        let validNumbers = allNumbers.filter(num => {
                            const numValue = parseFloat(num);
                            const numLength = num.length;
                            // Accept numbers up to 15 digits
                            return numValue > 0 && numLength <= 15 && 
                                   numValue !== 2025 && numValue !== 2024 && numValue !== 2023;
                        });
                        // Apply DSG Diensten filter if applicable
                        validNumbers = filterDSGInvoiceNumbers(validNumbers, description);
                        if (validNumbers.length > 0) {
                            // For DSG Diensten, prefer the longest number (invoice number)
                            if (isDSGDiensten && validNumbers.length > 1) {
                                factuurnummer = validNumbers[0]; // Take the longest (already sorted)
                            } else {
                                factuurnummer = validNumbers.length > 1 ? validNumbers.join(' / ') : validNumbers[0];
                            }
                        }
                    } else {
                        // Fallback: use the matched number directly
                        factuurnummer = matchStr;
                    }
                } else {
                    // Als laatste redmiddel: zoek naar nummerpatronen die op factuurnummers lijken
                    // Probeer eerst korte nummers (2-3 cijfers) die alleen in de omschrijving staan
                    // Dan langere nummers (4-10 cijfers)
                    
                    // First, check if there are multiple numbers close together (separated by /, , or "en")
                    // This handles cases like "025495930/ 025499435" in the description
                    // Pattern matches: "num1 / num2", "num1, num2", "num1 en num2", etc.
                    // Accept up to 15 digits for long invoice numbers
                    const multipleNumbersPattern = /\b([0-9]{2,15})\s*[\/,]\s*([0-9]{2,15})(?:\s*[\/,]\s*([0-9]{2,15}))*/g;
                    const multipleMatches = [...description.matchAll(multipleNumbersPattern)];
                    
                    // Also check for "en" separator (Dutch for "and")
                    if (multipleMatches.length === 0) {
                        const multipleNumbersPatternEn = /\b([0-9]{2,15})\s+en\s+([0-9]{2,15})(?:\s+en\s+([0-9]{2,15}))*/gi;
                        const multipleMatchesEn = [...description.matchAll(multipleNumbersPatternEn)];
                        if (multipleMatchesEn.length > 0) {
                            multipleMatches.push(...multipleMatchesEn);
                        }
                    }
                    
                    if (multipleMatches.length > 0) {
                        // Found multiple numbers together - extract all of them
                        const allMultipleNumbers = [];
                        for (const match of multipleMatches) {
                            for (let i = 1; i < match.length; i++) {
                                if (match[i]) {
                                    const num = match[i].trim();
                                    const numValue = parseFloat(num);
                                    // Validate it's a reasonable invoice number (accept up to 15 digits)
                                    const numLength = num.length;
                                    if (numValue > 0 && numLength <= 15 && 
                                        numValue !== 2025 && numValue !== 2024 && numValue !== 2023) {
                                        allMultipleNumbers.push(num);
                                    }
                                }
                            }
                        }
                        // Apply DSG Diensten filter if applicable
                        const filteredMultipleNumbers = filterDSGInvoiceNumbers(allMultipleNumbers, description);
                        if (filteredMultipleNumbers.length > 0) {
                            // For DSG Diensten, prefer the longest number (invoice number)
                            if (isDSGDiensten && filteredMultipleNumbers.length > 1) {
                                factuurnummer = filteredMultipleNumbers[0]; // Take the longest (already sorted)
                            } else {
                                factuurnummer = filteredMultipleNumbers.join(' / ');
                            }
                        }
                    }
                    
                    // If no multiple numbers found, try single number extraction
                    if (!factuurnummer) {
                        // Extract all numbers from description (accept up to 15 digits for long invoice numbers)
                        const allNumbers = description.match(/\b([0-9]{1,15})\b/g);
                        
                        if (allNumbers && allNumbers.length > 0) {
                            // Filter and prioritize numbers
                            const candidates = [];
                            
                            for (const numStr of allNumbers) {
                                const num = numStr.trim();
                                const numValue = parseFloat(num);
                                
                                // Skip if it's clearly not a factuurnummer
                                const numLength = num.length;
                                if (num.match(/^NL\d{2}[A-Z]{4}\d{10}$/) ||  // IBAN
                                    num.match(/^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}/) ||  // BIC
                                    num.match(/^\d{8}$/) ||  // Date (YYYYMMDD)
                                    num.match(/^\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4}$/) ||  // Date format
                                    numLength > 15 ||  // Too long (more than 15 digits)
                                    numValue === 2025 || numValue === 2024 || numValue === 2023 ||  // Year
                                    numValue <= 0) {  // Not positive
                                    continue;
                                }
                                
                                // Score based on length and position
                                const length = num.length;
                                const position = description.indexOf(num);
                                const score = length >= 4 ? 10 : (length === 3 ? 8 : 6); // Prefer longer numbers, but accept short ones
                                
                                candidates.push({ num, score, position });
                            }
                            
                            // Sort by score (higher is better), then by position (earlier is better)
                            candidates.sort((a, b) => {
                                if (b.score !== a.score) return b.score - a.score;
                                return a.position - b.position;
                            });
                            
                            // Take the best candidate
                            if (candidates.length > 0) {
                                factuurnummer = candidates[0].num;
                            }
                        }
                    }
                }
            }
            
            // Debug logging for first few rows
            if (i <= 3 && description) {
                console.log(`Regel ${i + 1} - Factuurnummer extractie:`, {
                    description: description.substring(0, 100),
                    factuurnummer: factuurnummer || 'Niet gevonden',
                    'Alle nummers in omschrijving': description.match(/\b([0-9]{1,10})\b/g)
                });
            }
        }
        
        // Also check in name field if description didn't yield results
        if (!factuurnummer && name) {
            const nameMatch = name.match(/\b([0-9]{2,10})\b/);
            if (nameMatch) {
                const num = nameMatch[1];
                const numValue = parseFloat(num);
                // Only use if it's a reasonable factuurnummer (not a year, not too large)
                if (numValue > 0 && numValue < 100000000 && 
                    numValue !== 2025 && numValue !== 2024 && numValue !== 2023) {
                    factuurnummer = num;
                }
            }
        }
        
        // Extract BIC from description or use provided BIC
        // Filter out own BIC (RABONL2U = Rabobank)
        const ownBICs = ['RABONL2U', 'RABONL2UXXX'];
        let extractedBIC = bic;
        if (extractedBIC && ownBICs.includes(extractedBIC.toUpperCase())) {
            extractedBIC = ''; // Don't show own BIC
        }
        
        if (!extractedBIC && description) {
            // Look for BIC pattern (8 or 11 characters, alphanumeric)
            // But exclude own BIC
            const bicMatches = description.match(/\b([A-Z]{4}[A-Z]{2}[A-Z0-9]{2}(?:[A-Z0-9]{3})?)\b/g);
            if (bicMatches) {
                // Filter out own BIC
                const filteredBICs = bicMatches.filter(b => !ownBICs.includes(b.toUpperCase()));
                if (filteredBICs.length > 0) {
                    extractedBIC = filteredBICs[0]; // Take first non-own BIC
                }
            }
        }
        
        // Extract tegenrekening IBAN from description if not in dedicated column
        // Filter out own IBAN (NL97RABO0156770776)
        const ownIBANs = ['NL97RABO0156770776'];
        let extractedTegenrekeningIban = tegenrekeningIban;
        if (extractedTegenrekeningIban && ownIBANs.includes(extractedTegenrekeningIban.toUpperCase())) {
            extractedTegenrekeningIban = ''; // Don't show own IBAN
        }
        
        if (!extractedTegenrekeningIban && description) {
            // Look for IBAN pattern in description (NL followed by 2 digits, 4 letters, 10 digits)
            const ibanMatches = description.match(/\b(NL\d{2}[A-Z]{4}\d{10})\b/g);
            if (ibanMatches) {
                // Filter out own IBAN
                const filteredIBANs = ibanMatches.filter(iban => !ownIBANs.includes(iban.toUpperCase()));
                if (filteredIBANs.length > 0) {
                    extractedTegenrekeningIban = filteredIBANs[0]; // Take first non-own IBAN
                }
            }
        }
        
        // Also check in the raw values array for IBAN/BIC columns we might have missed
        // This searches through ALL columns, not just the ones we mapped
        if (!extractedTegenrekeningIban) {
            // Look through all values for IBAN pattern
            for (let v of values) {
                const cleanVal = v.trim().replace(/"/g, '');
                // Match IBAN pattern (NL + 2 digits + 4 letters + 10 digits)
                const ibanPattern = /^NL\d{2}[A-Z]{4}\d{10}$/;
                if (cleanVal.match(ibanPattern)) {
                    if (!ownIBANs.includes(cleanVal.toUpperCase())) {
                        extractedTegenrekeningIban = cleanVal;
                        break;
                    }
                }
                // Also check if IBAN is embedded in text
                const embeddedIban = cleanVal.match(/\b(NL\d{2}[A-Z]{4}\d{10})\b/);
                if (embeddedIban && !ownIBANs.includes(embeddedIban[1].toUpperCase())) {
                    extractedTegenrekeningIban = embeddedIban[1];
                    break;
                }
            }
        }
        
        if (!extractedBIC) {
            // Look through all values for BIC pattern
            for (let v of values) {
                const cleanVal = v.trim().replace(/"/g, '');
                // Match BIC pattern (4 letters + 2 letters + 2 alphanumeric + optional 3 alphanumeric)
                const bicPattern = /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}(?:[A-Z0-9]{3})?$/;
                if (cleanVal.match(bicPattern)) {
                    if (!ownBICs.includes(cleanVal.toUpperCase())) {
                        extractedBIC = cleanVal;
                        break;
                    }
                }
                // Also check if BIC is embedded in text
                const embeddedBic = cleanVal.match(/\b([A-Z]{4}[A-Z]{2}[A-Z0-9]{2}(?:[A-Z0-9]{3})?)\b/);
                if (embeddedBic && !ownBICs.includes(embeddedBic[1].toUpperCase())) {
                    extractedBIC = embeddedBic[1];
                    break;
                }
            }
        }
        
        // Debug: log if we found IBAN/BIC
        if (i <= 3) {
            console.log(`Regel ${i + 1} - IBAN/BIC extractie:`, {
                'Tegenrekening IBAN': extractedTegenrekeningIban || 'Niet gevonden',
                'BIC': extractedBIC || 'Niet gevonden',
                'Alle waarden (voor IBAN/BIC check)': values.map(v => v.trim().replace(/"/g, '')).slice(0, 15)
            });
        }
        
        if (!dateStr || !amountStr) {
            console.warn(`Regel ${i + 1} mist datum of bedrag:`, { dateStr, amountStr });
            continue;
        }
        
        // Parse date (Rabobank format: YYYY-MM-DD)
        let date = parseDate(dateStr);
        if (!date) {
            console.warn(`Regel ${i + 1}: Kon datum niet parsen: ${dateStr}`);
            continue;
        }
        
        // Parse amount (Rabobank uses comma as decimal separator, negative for debits)
        const amount = parseAmount(amountStr, code);
        if (amount === null) {
            console.warn(`Regel ${i + 1}: Kon bedrag niet parsen: ${amountStr}`);
            continue;
        }
        
        // Store all CSV data in original object for info display
        const csvData = {};
        headers.forEach((header, idx) => {
            const cleanHeader = header.trim().replace(/"/g, '');
            csvData[cleanHeader] = values[idx]?.trim().replace(/"/g, '') || '';
        });
        
        // If still not found, search in all CSV fields combined as last resort
        if (!factuurnummer) {
            const allText = Object.values(csvData).join(' ');
            const factuurMatch = 
                allText.match(/Factuur[:\s]+([0-9]+)/i) ||
                allText.match(/Factuurnr[.:\s]+([0-9]+)/i) ||
                allText.match(/Factuurnummer[.:\s]+([0-9]+)/i) ||
                allText.match(/Re\s*Nr\.?\s*([0-9]+)/i) ||
                allText.match(/Invoice\s*[#:]?\s*([0-9]+)/i) ||
                allText.match(/\bNr\.?\s*([0-9]+)/i) ||
                allText.match(/Fact\.?\s*([0-9]+)/i) ||
                allText.match(/Ref\.?\s*([0-9]+)/i) ||
                allText.match(/Referentie[:\s]+([0-9]+)/i);
            
            if (factuurMatch) {
                factuurnummer = factuurMatch[1];
            }
        }
        
        // Debug logging for factuurnummer extraction
        if (i <= 5) {
            const omschrijving1 = getValue(['omschrijving-1', 'omschrijving 1', 'beschrijving-1', 'beschrijving 1', 'omschrijving1']);
            console.log(`Regel ${i + 1} - Factuurnummer extractie:`, {
                'Omschrijving-1': omschrijving1 || 'Leeg',
                'Description': description ? description.substring(0, 100) : 'Leeg',
                'Gevonden factuurnummer': factuurnummer || 'Niet gevonden',
                'Bedrijfsnaam': extractedCompany || name || 'Onbekend'
            });
        }
        
        transactions.push({
            date: date,
            amount: amount, // Keep sign (negative for outgoing, positive for incoming)
            name: extractedCompany || name || 'Onbekend',
            description: description,
            tegenrekening_iban: extractedTegenrekeningIban,
            bic: extractedBIC,
            factuurnummer: factuurnummer,
            csv_data: csvData, // Store all CSV columns for info display
            original: {
                date: dateStr,
                amount: amountStr,
                name: name,
                code: code,
                description: description,
                tegenrekening_iban: tegenrekeningIban,
                bic: bic
            }
        });
    }
    
    console.log(`CSV parsing voltooid: ${transactions.length} transacties gevonden`);
    return transactions;
}

function parseCSVLine(line) {
    const values = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        
        if (char === '"') {
            inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
            values.push(current);
            current = '';
        } else {
            current += char;
        }
    }
    values.push(current);
    
    return values;
}

function parseDate(dateStr) {
    // Try multiple date formats
    const formats = [
        /^(\d{2})-(\d{2})-(\d{4})$/, // DD-MM-YYYY
        /^(\d{4})-(\d{2})-(\d{2})$/, // YYYY-MM-DD
        /^(\d{2})\/(\d{2})\/(\d{4})$/, // DD/MM/YYYY
        /^(\d{4})\/(\d{2})\/(\d{2})$/, // YYYY/MM/DD
    ];
    
    for (const format of formats) {
        const match = dateStr.match(format);
        if (match) {
            if (format === formats[0] || format === formats[2]) {
                // DD-MM-YYYY or DD/MM/YYYY
                return `${match[3]}-${match[2]}-${match[1]}`;
            } else {
                // YYYY-MM-DD or YYYY/MM/DD
                return `${match[1]}-${match[2]}-${match[3]}`;
            }
        }
    }
    
    return null;
}

function parseAmount(amountStr, code) {
    if (!amountStr) return null;
    
    // Rabobank format: uses comma as decimal separator, dot for thousands
    // Examples: "-162,30" or "+2200,00" or "-49,31" or "+3140,95"
    // Remove spaces and currency symbols
    let clean = amountStr.trim().replace(/[€$£\s]/g, '');
    
    // Check if already has sign - respect the explicit + or - sign
    const hasExplicitSign = clean.startsWith('-') || clean.startsWith('+');
    const isNegative = clean.startsWith('-');
    const isPositive = clean.startsWith('+');
    
    // Remove sign for parsing
    if (hasExplicitSign) {
        clean = clean.substring(1);
    }
    
    // Replace comma with dot for decimal, remove dots (thousands separator)
    clean = clean.replace(/\./g, '').replace(',', '.');
    
    const amount = parseFloat(clean);
    
    if (isNaN(amount)) {
        console.warn(`Kon bedrag niet parsen: ${amountStr}`);
        return null;
    }
    
    // If explicit sign is present, use it directly
    if (hasExplicitSign) {
        return isNegative ? -Math.abs(amount) : Math.abs(amount);
    }
    
    // Otherwise, determine sign based on code
    // Rabobank codes: 'eb' = elektronische betaling (debit), 'cb' = credit, 'ei' = incasso, etc.
    const debitCodes = ['eb', 'ei', 'db', 'bc', 'bg', 'id', 'cc'];
    const isDebit = code && debitCodes.includes(code.toLowerCase());
    
    return isDebit ? -Math.abs(amount) : Math.abs(amount);
}

function matchTransactionsWithInvoices(transactions, invoices) {
    const matches = [];
    const usedTransactions = new Set();
    
    for (const invoice of invoices) {
        const invoiceAmount = parseFloat(invoice.amount_total) || 0;
        const invoiceCompany = (invoice.company || '').toLowerCase().trim();
        
        // Find best matching transaction
        let bestMatch = null;
        let bestScore = 0;
        
        for (let i = 0; i < transactions.length; i++) {
            if (usedTransactions.has(i)) continue;
            
            const trans = transactions[i];
            
            // Amount match (within 0.01 tolerance)
            const amountMatch = Math.abs(trans.amount - invoiceAmount) < 0.01;
            if (!amountMatch) continue;
            
            // Company name match (fuzzy)
            const companyMatch = matchCompanyName(trans.name, invoiceCompany);
            
            // Calculate score
            const score = amountMatch ? 1 : 0;
            const nameScore = companyMatch;
            const totalScore = score + nameScore;
            
            if (totalScore > bestScore) {
                bestMatch = { transaction: trans, invoice: invoice, score: totalScore, nameMatch: companyMatch };
                bestScore = totalScore;
            }
        }
        
        if (bestMatch && bestMatch.score > 0.5) {
            matches.push(bestMatch);
            usedTransactions.add(transactions.indexOf(bestMatch.transaction));
        }
    }
    
    return matches;
}

async function autoMatchInvoiceWithTransaction(invoice) {
    try {
        console.log(`Auto-matching invoice ${invoice.id} (${invoice.company}, ${invoice.invoice_number})...`);
        
        // Get all open bank transactions (not linked to an invoice)
        const { data: transactions, error: transError } = await db
            .from('bank_transactions')
            .select('*')
            .is('invoice_id', null) // Only transactions not yet linked
            .order('date', { ascending: false })
            .limit(100); // Limit to recent transactions
        
        if (transError) {
            console.error('Error fetching transactions:', transError);
            return;
        }
        
        if (!transactions || transactions.length === 0) {
            console.log('No open transactions found for matching');
            return;
        }
        
        console.log(`Found ${transactions.length} open transactions to check`);
        
        const invoiceAmount = parseFloat(invoice.amount_total) || 0;
        const invoiceCompany = (invoice.company || '').toLowerCase().trim();
        const invoiceNumber = (invoice.invoice_number || '').trim();
        const invoiceDate = invoice.invoice_date ? new Date(invoice.invoice_date) : null;
        
        // Find best matching transaction
        let bestMatch = null;
        let bestScore = 0;
        
        for (const trans of transactions) {
            let score = 0;
            
            // 1. Amount match (within 0.01 tolerance) - REQUIRED
            const transAmount = Math.abs(parseFloat(trans.amount) || 0);
            const amountMatch = Math.abs(transAmount - Math.abs(invoiceAmount)) < 0.01;
            
            if (!amountMatch) {
                continue; // Skip if amount doesn't match
            }
            
            score += 1.0; // Amount match is required
            
            // 2. Invoice number match (if both have it) - HIGH PRIORITY
            if (invoiceNumber && trans.factuurnummer) {
                const transInvoiceNr = trans.factuurnummer.toString().trim();
                if (transInvoiceNr === invoiceNumber || transInvoiceNr.includes(invoiceNumber) || invoiceNumber.includes(transInvoiceNr)) {
                    score += 2.0; // High score for invoice number match
                    console.log(`  → Invoice number match: ${invoiceNumber} = ${transInvoiceNr}`);
                }
            }
            
            // 3. Company name match (fuzzy)
            const companyMatch = matchCompanyName(trans.name, invoiceCompany);
            score += companyMatch * 1.5; // Medium-high priority
            
            // 4. Date match (within 30 days)
            if (invoiceDate && trans.date) {
                const transDate = new Date(trans.date);
                const daysDiff = Math.abs((invoiceDate - transDate) / (1000 * 60 * 60 * 24));
                if (daysDiff <= 30) {
                    score += 0.5; // Bonus for date proximity
                } else if (daysDiff <= 60) {
                    score += 0.2; // Smaller bonus for 30-60 days
                }
            }
            
            if (score > bestScore) {
                bestMatch = trans;
                bestScore = score;
            }
        }
        
        // If we found a good match (score > 1.5), automatically link them
        if (bestMatch && bestScore >= 1.5) {
            console.log(`  → Match gevonden! Transactie ${bestMatch.id} (score: ${bestScore.toFixed(2)})`);
            console.log(`    Factuur: ${invoice.company} - ${invoice.invoice_number} (€${invoiceAmount.toFixed(2)})`);
            console.log(`    Transactie: ${bestMatch.name} - ${bestMatch.factuurnummer || 'geen nummer'} (€${Math.abs(bestMatch.amount).toFixed(2)})`);
            
            // Get transaction date for payment_date
            const paymentDate = bestMatch.date || null;
            
            // Link transaction to invoice
            const { error: linkError } = await db
                .from('bank_transactions')
                .update({
                    invoice_id: invoice.id
                })
                .eq('id', bestMatch.id);
            
            if (linkError) {
                console.error('Error linking transaction:', linkError);
                return;
            }
            
            // Update invoice with payment_date
            const { error: invoiceError } = await db
                .from('invoices')
                .update({
                    payment_date: paymentDate
                })
                .eq('id', invoice.id);
            
            if (invoiceError) {
                console.error('Error updating invoice payment_date:', invoiceError);
                return;
            }
            
            // Rename invoice file based on transaction date
            try {
                await renameInvoiceFile(invoice, paymentDate);
            } catch (renameError) {
                console.warn('Error renaming invoice file (continuing anyway):', renameError);
            }
            
            console.log(`  ✅ Automatisch gekoppeld! Payment date: ${paymentDate}`);
        } else {
            console.log(`  → Geen goede match gevonden (beste score: ${bestScore.toFixed(2)}, vereist: 1.5)`);
        }
        
    } catch (error) {
        console.error('Error in autoMatchInvoiceWithTransaction:', error);
        // Don't throw - this is non-critical
    }
}

function matchCompanyName(transactionName, invoiceCompany) {
    if (!transactionName || !invoiceCompany) return 0;
    
    const transName = transactionName.toLowerCase().trim();
    const invName = invoiceCompany.toLowerCase().trim();
    
    // Exact match
    if (transName === invName) return 1.0;
    
    // Contains match
    if (transName.includes(invName) || invName.includes(transName)) return 0.8;
    
    // Word match (check if key words match)
    const transWords = transName.split(/\s+/).filter(w => w.length > 2);
    const invWords = invName.split(/\s+/).filter(w => w.length > 2);
    
    let matchingWords = 0;
    for (const word of invWords) {
        if (transWords.some(tw => tw.includes(word) || word.includes(tw))) {
            matchingWords++;
        }
    }
    
    if (invWords.length > 0) {
        return matchingWords / invWords.length * 0.6;
    }
    
    return 0;
}

function displayMatches(matches) {
    const matchesList = document.getElementById('matches-list');
    
    if (matches.length === 0) {
        matchesList.innerHTML = '<p>Geen matches gevonden</p>';
        return;
    }
    
    matchesList.innerHTML = matches.map((match, index) => {
        const inv = match.invoice;
        const trans = match.transaction;
        const nameMatchClass = match.nameMatch > 0.7 ? 'badge-success' : match.nameMatch > 0.4 ? 'badge-warning' : 'badge-danger';
        
        return `
            <div class="match-item">
                <div class="match-item-info">
                    <strong>${inv.company || 'Onbekend'}</strong>
                    <small>
                        Factuur: ${inv.invoice_number || '-'} | 
                        Bedrag: € ${(parseFloat(inv.amount_total) || 0).toFixed(2)} | 
                        <span class="badge ${nameMatchClass}">Naam match: ${(match.nameMatch * 100).toFixed(0)}%</span>
                    </small>
                </div>
                <div class="match-item-amount">→</div>
                <div class="match-item-info">
                    <strong>${trans.name}</strong>
                    <small>
                        Bank: ${trans.date} | 
                        Bedrag: € ${trans.amount.toFixed(2)}
                    </small>
                </div>
            </div>
        `;
    }).join('');
}

async function confirmMatches() {
    const matches = window.bankMatches;
    if (!matches || matches.length === 0) return;
    
    const statusDiv = document.getElementById('bank-import-status');
    const confirmBtn = document.getElementById('confirm-matches-btn');
    
    confirmBtn.disabled = true;
    confirmBtn.textContent = '⏳ Verwerken...';
    
    statusDiv.classList.remove('hidden', 'success', 'error');
    statusDiv.classList.add('loading');
    statusDiv.textContent = 'Matches verwerken en bestanden hernoemen...';
    
    let successCount = 0;
    let errorCount = 0;
    
    try {
        for (let i = 0; i < matches.length; i++) {
            const match = matches[i];
            const invoice = match.invoice;
            const transaction = match.transaction;
            
            statusDiv.textContent = `Verwerken ${i + 1}/${matches.length}: ${invoice.company || 'Onbekend'}...`;
            
            try {
                // Update invoice with payment_date
                // Try to update, if column doesn't exist, we'll catch it
                const updateData = { payment_date: transaction.date };
                
                const { error: updateError } = await db
                    .from('invoices')
                    .update(updateData)
                    .eq('id', invoice.id);
                
                if (updateError) {
                    // If column doesn't exist, log warning but continue
                    if (updateError.code === '42703' || updateError.message.includes('does not exist')) {
                        console.warn(`Kolom payment_date bestaat niet. Update wordt overgeslagen voor factuur ${invoice.id}`);
                        // Continue without updating payment_date
                    } else {
                        throw updateError;
                    }
                }
                
                // Rename file with bank transaction date
                await renameInvoiceFile(invoice, transaction.date);
                
                successCount++;
            } catch (error) {
                console.error(`Fout bij verwerken match ${i + 1}:`, error);
                errorCount++;
            }
        }
        
        statusDiv.classList.remove('loading');
        statusDiv.classList.add('success');
        statusDiv.textContent = `✓ ${successCount} factuur(en) bijgewerkt en bestand(en) hernoemd!`;
        
        if (errorCount > 0) {
            statusDiv.textContent += ` (${errorCount} fout(en))`;
        }
        
        // Reload invoices
        setTimeout(() => {
            loadFacturen();
            loadDashboardData();
        }, 1000);
        
    } catch (error) {
        console.error('Confirm matches error:', error);
        statusDiv.classList.remove('loading');
        statusDiv.classList.add('error');
        statusDiv.textContent = 'Fout bij verwerken: ' + error.message;
    }
    
    confirmBtn.disabled = false;
    confirmBtn.textContent = '✓ Bevestig Matches en Hernoem Bestanden';
}

async function renameInvoiceFile(invoice, paymentDate) {
    const oldFilename = invoice.processed_filename || invoice.file_path;
    if (!oldFilename) {
        console.warn(`Geen bestandsnaam voor factuur ${invoice.id}`);
        return;
    }
    
    // Extract parts from old filename
    // Format: BEDRIJF_DATUM_NR_GROOTBOEK_BTW.pdf or DATUM_BEDRIJF_NR_GROOTBOEK_BTW.pdf
    const parts = oldFilename.replace('.pdf', '').split('_');
    
    // Find company name (usually first or second part)
    let company = invoice.company || '';
    // Clean company name for filename
    company = company.toUpperCase().replace(/[^A-Z0-9]/g, '');
    
    // Find invoice number
    const invoiceNumber = invoice.invoice_number || parts.find(p => /^\d+$/.test(p)) || '';
    
    // Find ledger account
    const ledgerAccount = invoice.ledger_account || parts.find(p => /^\d{4}$/.test(p)) || '';
    
    // Find BTW suffix
    const btwSuffix = parts.find(p => p.startsWith('BTW')) || 'BTW21';
    
    // New filename format: DATUM_BEDRIJF_NR_GROOTBOEK_BTW.pdf
    const newFilename = `${paymentDate}_${company}_${invoiceNumber}_${ledgerAccount}_${btwSuffix}.pdf`;
    
    try {
        // Call Edge Function to rename file
        const { data, error } = await db.functions.invoke('rename-and-copy-invoice', {
            body: {
                invoiceId: invoice.id,
                oldFilename: oldFilename,
                newFilename: newFilename,
                paymentDate: paymentDate
            }
        });
        
        if (error) {
            console.error('Rename error:', error);
            throw error;
        }
        
        console.log(`Bestand hernoemd: ${oldFilename} → ${newFilename}`);
    } catch (error) {
        console.error('Fout bij hernoemen bestand:', error);
        throw error;
    }
}

// ============================================
// PERIOD DROPDOWN POPULATION
// ============================================

function populatePeriodDropdowns(prefix = '') {
    // For now, focus on 2025 only as requested
    const targetYear = 2025;
    const currentDate = new Date();
    const currentMonth = currentDate.getMonth() + 1;
    
    // Only show 2025 for now
    const years = [targetYear];
    
    const monthNames = {
        '01': 'Januari', '02': 'Februari', '03': 'Maart',
        '04': 'April', '05': 'Mei', '06': 'Juni',
        '07': 'Juli', '08': 'Augustus', '09': 'September',
        '10': 'Oktober', '11': 'November', '12': 'December'
    };
    
    // Populate month dropdown
    const maandSelect = document.getElementById(prefix ? `${prefix}-maand-select` : 'maand-select');
    if (maandSelect) {
        maandSelect.innerHTML = '';
        
        // Add months for all years (newest first: next year, current year, previous year)
        for (let yearIdx = years.length - 1; yearIdx >= 0; yearIdx--) {
            const year = years[yearIdx];
            for (let month = 12; month >= 1; month--) {
                const monthStr = String(month).padStart(2, '0');
                const option = document.createElement('option');
                option.value = `${year}-${monthStr}`;
                option.textContent = `${monthNames[monthStr]} ${year}`;
                // Select October 2025 by default (or current month if it's 2025)
                if (year === targetYear && month === 10) {
                    option.selected = true;
                } else if (year === targetYear && month === currentMonth && currentDate.getFullYear() === targetYear) {
                    option.selected = true;
                }
                maandSelect.appendChild(option);
            }
        }
    }
    
    // Populate quarter dropdown
    const kwartaalSelect = document.getElementById(prefix ? `${prefix}-kwartaal-select` : 'kwartaal-select');
    if (kwartaalSelect) {
        kwartaalSelect.innerHTML = '';
        const currentQuarter = Math.ceil(currentMonth / 3);
        
        // Add quarters for all years (newest first)
        for (let yearIdx = years.length - 1; yearIdx >= 0; yearIdx--) {
            const year = years[yearIdx];
            for (let q = 4; q >= 1; q--) {
                const option = document.createElement('option');
                option.value = `${year}-Q${q}`;
                const quarterNames = {
                    1: 'Q1 (jan-mrt)',
                    2: 'Q2 (apr-jun)',
                    3: 'Q3 (jul-sep)',
                    4: 'Q4 (okt-dec)'
                };
                option.textContent = `${quarterNames[q]} ${year}`;
                // Select Q4 2025 by default (or current quarter if it's 2025)
                if (year === targetYear && q === 4) {
                    option.selected = true;
                } else if (year === targetYear && q === currentQuarter && currentDate.getFullYear() === targetYear) {
                    option.selected = true;
                }
                kwartaalSelect.appendChild(option);
            }
        }
    }
}

// ============================================
// TRANSACTIES TAB FUNCTIONS
// ============================================

// Initialize transacties tab event listeners
function initTransactiesTab() {
    // Populate period dropdowns dynamically
    populatePeriodDropdowns('transacties');
    
    // Period toggle - use specific selectors for transacties tab
    const maandToggle = document.getElementById('transacties-maand-toggle');
    const kwartaalToggle = document.getElementById('transacties-kwartaal-toggle');
    const maandSelect = document.getElementById('transacties-maand-select');
    const kwartaalSelect = document.getElementById('transacties-kwartaal-select');
    
    if (maandToggle && maandSelect) {
        maandToggle.addEventListener('click', () => {
            maandToggle.classList.add('active');
            if (kwartaalToggle) kwartaalToggle.classList.remove('active');
            maandSelect.classList.remove('hidden');
            if (kwartaalSelect) kwartaalSelect.classList.add('hidden');
            loadTransacties();
        });
    }
    
    if (kwartaalToggle && kwartaalSelect) {
        kwartaalToggle.addEventListener('click', () => {
            kwartaalToggle.classList.add('active');
            if (maandToggle) maandToggle.classList.remove('active');
            kwartaalSelect.classList.remove('hidden');
            if (maandSelect) maandSelect.classList.add('hidden');
            loadTransacties();
        });
    }
    
    // Period selectors
    if (maandSelect) {
        maandSelect.addEventListener('change', () => loadTransacties());
    }
    if (kwartaalSelect) {
        kwartaalSelect.addEventListener('change', () => loadTransacties());
    }
    
    // Filters
    const statusFilter = document.getElementById('transacties-filter-status');
    const searchFilter = document.getElementById('transacties-filter-search');
    
    if (statusFilter) {
        statusFilter.addEventListener('change', () => loadTransacties());
    }
    if (searchFilter) {
        searchFilter.addEventListener('input', () => loadTransacties());
    }
    
    // Delete all transactions button
    const wisTransactiesBtn = document.getElementById('wis-transacties-btn');
    if (wisTransactiesBtn) {
        wisTransactiesBtn.addEventListener('click', wisAlleTransacties);
    }
}

// Function to delete all invoices
async function wisAlleFacturen() {
    // Double confirmation
    const bevestig1 = confirm('⚠️ WAARSCHUWING: Je gaat ALLE facturen permanent verwijderen!\n\nDit kan niet ongedaan worden gemaakt.\n\nKlik op "Annuleren" om te stoppen, of "OK" om door te gaan.');
    
    if (!bevestig1) {
        return;
    }
    
    const bevestig2 = confirm('⚠️ LAATSTE KANS!\n\nWeet je zeker dat je ALLE facturen wilt verwijderen?\n\nKlik op "Annuleren" om te stoppen.');
    
    if (!bevestig2) {
        return;
    }
    
    try {
        const wisBtn = document.getElementById('wis-facturen-btn');
        if (wisBtn) {
            wisBtn.disabled = true;
            wisBtn.textContent = '⏳ Bezig met verwijderen...';
        }
        
        console.log('Verwijderen van alle facturen...');
        
        // First, get count of invoices for feedback
        const { count: invoiceCount, error: countError } = await db
            .from('invoices')
            .select('*', { count: 'exact', head: true });
        
        if (countError) {
            console.warn('Could not get invoice count:', countError);
        } else {
            console.log(`Gevonden ${invoiceCount || 0} facturen om te verwijderen`);
        }
        
        // Delete all invoices - use a condition that matches all rows
        // Option 1: Use .neq() with a UUID that will never exist
        // Option 2: Use .not().is('null') if id column is required
        // Option 3: Fetch all IDs first and delete them (more reliable)
        
        // Try approach: delete in batches or use a WHERE clause that matches all
        let deletedCount = 0;
        let deleteError = null;
        
        try {
            // Method 1: Try to delete with a condition that matches all (id is not a specific UUID)
            const { data: deletedInvoices, error } = await db
                .from('invoices')
                .delete()
                .neq('id', '00000000-0000-0000-0000-000000000000'); // This should match all UUIDs except this one
            
            if (error) {
                console.error('Delete method 1 failed:', error);
                deleteError = error;
                
                // Method 2: Try using .not().is('null') if id is required
                try {
                    const { data: deletedInvoices2, error: error2 } = await db
                        .from('invoices')
                        .delete()
                        .not('id', 'is', null);
                    
                    if (error2) {
                        console.error('Delete method 2 also failed:', error2);
                        deleteError = error2;
                        
                        // Method 3: Fetch all IDs and delete one by one (last resort)
                        console.log('Trying method 3: Fetch all IDs and delete individually...');
                        const { data: allInvoices, error: fetchError } = await db
                            .from('invoices')
                            .select('id');
                        
                        if (!fetchError && allInvoices && allInvoices.length > 0) {
                            console.log(`Found ${allInvoices.length} invoices, deleting individually...`);
                            for (const invoice of allInvoices) {
                                const { error: singleDeleteError } = await db
                                    .from('invoices')
                                    .delete()
                                    .eq('id', invoice.id);
                                
                                if (!singleDeleteError) {
                                    deletedCount++;
                                } else {
                                    console.error(`Error deleting invoice ${invoice.id}:`, singleDeleteError);
                                }
                            }
                            deleteError = null; // Success
                        } else {
                            deleteError = fetchError || new Error('No invoices found');
                        }
                    } else {
                        deletedCount = deletedInvoices2?.length || 0;
                        deleteError = null;
                    }
                } catch (method2Error) {
                    deleteError = method2Error;
                }
            } else {
                deletedCount = deletedInvoices?.length || invoiceCount || 0;
                deleteError = null;
            }
        } catch (deleteException) {
            console.error('Delete exception:', deleteException);
            deleteError = deleteException;
        }
        
        if (deleteError) {
            console.error('Final delete error:', deleteError);
            
            // Check if it's an RLS policy error
            if (deleteError.code === '42501' || deleteError.message?.includes('permission denied') || deleteError.message?.includes('row-level security') || deleteError.message?.includes('policy')) {
                throw new Error(`RLS policy ontbreekt voor DELETE op invoices tabel.\n\nVoer deze SQL uit in Supabase:\n\nDROP POLICY IF EXISTS "Allow authenticated users to delete invoices" ON invoices;\nCREATE POLICY "Allow authenticated users to delete invoices" ON invoices FOR DELETE TO authenticated USING (true);\n\nOf voer het hele bestand uit: docs/invoices_rls_policies.sql`);
            }
            
            throw deleteError;
        }
        
        console.log(`✓ ${deletedCount} facturen verwijderd`);
        
        // Also clear any invoice links from bank_transactions
        try {
            const { error: linkError } = await db
                .from('bank_transactions')
                .update({ invoice_id: null })
                .not('invoice_id', 'is', null);
            
            if (!linkError) {
                console.log('✓ Invoice links verwijderd uit banktransacties');
            } else {
                console.warn('Kon invoice links niet verwijderen uit transacties (niet kritiek):', linkError);
            }
        } catch (linkError) {
            console.warn('Kon invoice links niet verwijderen uit transacties (niet kritiek):', linkError);
        }
        
        alert(`✓ Alle facturen zijn succesvol verwijderd! (${deletedCount} facturen verwijderd)`);
        
        // Reload invoices list and dashboard
        loadFacturen();
        loadDashboardData();
        
    } catch (error) {
        console.error('Fout bij verwijderen facturen:', error);
        alert('❌ Fout bij verwijderen: ' + (error.message || 'Onbekende fout'));
    } finally {
        const wisBtn = document.getElementById('wis-facturen-btn');
        if (wisBtn) {
            wisBtn.disabled = false;
            wisBtn.textContent = '🗑️ Wis Alle Facturen';
        }
    }
}

// Function to delete all bank transactions
async function wisAlleTransacties() {
    // PIN code verification
    const enteredPin = prompt('🔒 Pincode vereist\n\nVoer de pincode in om alle transacties te wissen:');
    
    if (enteredPin === null) {
        // User cancelled
        return;
    }
    
    if (enteredPin !== DELETE_TRANSACTIONS_PIN) {
        alert('❌ Onjuiste pincode. Wis actie geannuleerd.');
        return;
    }
    
    // Double confirmation
    const bevestig1 = confirm('⚠️ WAARSCHUWING: Je gaat ALLE bank transacties permanent verwijderen!\n\nDit kan niet ongedaan worden gemaakt.\n\nKlik op "Annuleren" om te stoppen, of "OK" om door te gaan.');
    
    if (!bevestig1) {
        return;
    }
    
    const bevestig2 = confirm('⚠️ LAATSTE KANS!\n\nWeet je zeker dat je ALLE transacties wilt verwijderen?\n\nKlik op "Annuleren" om te stoppen.');
    
    if (!bevestig2) {
        return;
    }
    
    try {
        const wisBtn = document.getElementById('wis-transacties-btn');
        if (wisBtn) {
            wisBtn.disabled = true;
            wisBtn.textContent = '⏳ Bezig met verwijderen...';
        }
        
        // Delete all transactions
        // First get count for confirmation
        const { count } = await db
            .from('bank_transactions')
            .select('*', { count: 'exact', head: true });
        
        console.log(`Verwijderen van ${count || 0} transacties...`);
        
        // Delete all transactions
        // We'll delete in batches to avoid issues, or use a condition that matches all
        // Since we can't use .delete() without a filter, we'll use a condition that's always true
        const { data, error } = await db
            .from('bank_transactions')
            .delete()
            .gte('date', '1900-01-01'); // This matches all rows since dates are always after 1900
        
        if (error) {
            throw error;
        }
        
        alert('✓ Alle transacties zijn succesvol verwijderd!');
        
        // Reload transactions list
        loadTransacties();
        
    } catch (error) {
        console.error('Fout bij verwijderen transacties:', error);
        alert('❌ Fout bij verwijderen: ' + (error.message || 'Onbekende fout'));
    } finally {
        const wisBtn = document.getElementById('wis-transacties-btn');
        if (wisBtn) {
            wisBtn.disabled = false;
            wisBtn.textContent = '🗑️ Wis Alle Transacties';
        }
    }
}

async function loadTransacties() {
    const container = document.getElementById('transacties-lijst');
    if (!container) return;
    
    container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    
    try {
        // Get selected period
        const maandSelect = document.getElementById('transacties-maand-select');
        const kwartaalSelect = document.getElementById('transacties-kwartaal-select');
        const isKwartaal = kwartaalSelect && !kwartaalSelect.classList.contains('hidden');
        let selectedPeriod = isKwartaal ? (kwartaalSelect?.value || '') : (maandSelect?.value || '');
        
        console.log('Geselecteerde periode:', selectedPeriod, 'isKwartaal:', isKwartaal);
        console.log('Maand select value:', maandSelect?.value);
        console.log('Kwartaal select value:', kwartaalSelect?.value);
        
        // Get transactions from database
        console.log('Laden transacties uit database...');
        const { data: transactions, error } = await db
            .from('bank_transactions')
            .select('*, invoices(id, company, invoice_number, amount_total, processed_filename, ledger_account)')
            .order('date', { ascending: false });
        
        console.log('Transacties query result:', { transactions, error });
        
        // If no period selected or period seems wrong, try to auto-detect from transactions
        if (transactions && transactions.length > 0) {
            // Find the most recent transaction date
            const mostRecent = transactions[0];
            if (mostRecent && mostRecent.date) {
                const transYear = mostRecent.date.substring(0, 4);
                const transMonth = mostRecent.date.substring(5, 7);
                const suggestedPeriod = `${transYear}-${transMonth}`;
                console.log('Meest recente transactie:', mostRecent.date, 'suggested period:', suggestedPeriod);
                
                // Update dropdown if it's empty or wrong (e.g., 2026 instead of 2025)
                if (!selectedPeriod || selectedPeriod.includes('2026') || !selectedPeriod.startsWith(transYear)) {
                    if (maandSelect && !isKwartaal) {
                        // Find and select the correct option
                        const option = Array.from(maandSelect.options).find(opt => opt.value === suggestedPeriod);
                        if (option) {
                            // Clear all selections first
                            Array.from(maandSelect.options).forEach(opt => opt.selected = false);
                            option.selected = true;
                            selectedPeriod = suggestedPeriod;
                            console.log('✅ Periode gecorrigeerd naar:', selectedPeriod);
                        } else {
                            console.warn('⚠️ Periode optie niet gevonden in dropdown:', suggestedPeriod);
                        }
                    }
                }
            }
        }
        
        if (error) {
            // Table might not exist yet
            if (error.code === '42P01' || error.message.includes('does not exist') || error.message.includes('schema cache')) {
                container.innerHTML = `
                    <div class="empty-state">
                        <h3>Bank Transacties Tabel Ontbreekt</h3>
                        <p>De <code>bank_transactions</code> tabel bestaat nog niet in Supabase.</p>
                        <div style="margin-top: 24px; padding: 20px; background: var(--dark-bg); border-radius: 8px; border: 1px solid var(--card-border);">
                            <p style="margin-bottom: 12px; font-weight: 600;">Maak deze tabel aan met de volgende SQL:</p>
                            <pre style="background: #000; padding: 16px; border-radius: 6px; overflow-x: auto; font-size: 11px; color: #0f0; margin: 0; max-height: 300px; overflow-y: auto;"><code>CREATE TABLE IF NOT EXISTS bank_transactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  name TEXT,
  description TEXT,
  csv_source TEXT,
  invoice_id UUID REFERENCES invoices(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bank_transactions_date ON bank_transactions(date);
CREATE INDEX IF NOT EXISTS idx_bank_transactions_invoice_id ON bank_transactions(invoice_id);

ALTER TABLE bank_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated users to read transactions"
ON bank_transactions FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow authenticated users to insert transactions"
ON bank_transactions FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update transactions"
ON bank_transactions FOR UPDATE TO authenticated USING (true) WITH CHECK (true);</code></pre>
                            <p style="margin-top: 16px; font-size: 13px; color: var(--text-secondary);">
                                📋 Ga naar <strong>Supabase Dashboard → SQL Editor</strong> → kopieer en voer deze query uit
                            </p>
                            <p style="margin-top: 8px; font-size: 12px; color: var(--text-secondary);">
                                Na het aanmaken van de tabel, upload de CSV opnieuw in de "Transacties" tab.
                            </p>
                        </div>
                    </div>
                `;
                return;
            }
            throw error;
        }
        
        if (!transactions || transactions.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>Geen transacties gevonden in database</h3>
                    <p>Upload een CSV bestand bovenaan deze tab om transacties op te slaan.</p>
                    <p style="margin-top: 12px; font-size: 13px; color: var(--text-secondary);">
                        ⚠ Als je al een CSV hebt geüpload voordat de tabel bestond, upload deze opnieuw.
                    </p>
                </div>
            `;
            return;
        }
        
        console.log(`Totaal transacties in database: ${transactions.length}`);
        console.log('Geselecteerde periode:', selectedPeriod);
        
        // Filter by period
        let filtered = filterTransactionsByPeriod(transactions, selectedPeriod);
        console.log(`Transacties na periode filter (${selectedPeriod}): ${filtered.length}`);
        
        // Apply filters
        const statusFilter = document.getElementById('transacties-filter-status')?.value || '';
        const searchFilter = document.getElementById('transacties-filter-search')?.value.toLowerCase() || '';
        
        if (statusFilter === 'gekoppeld') {
            filtered = filtered.filter(t => t.invoice_id);
            console.log(`Na status filter (gekoppeld): ${filtered.length}`);
        } else if (statusFilter === 'open') {
            filtered = filtered.filter(t => !t.invoice_id);
            console.log(`Na status filter (open): ${filtered.length}`);
        }
        
        if (searchFilter) {
            filtered = filtered.filter(t => 
                (t.name && t.name.toLowerCase().includes(searchFilter)) ||
                (t.amount && t.amount.toString().includes(searchFilter))
            );
            console.log(`Na zoek filter: ${filtered.length}`);
        }
        
        console.log('Eindresultaat transacties:', filtered);
        
        // Render transactions
        renderTransacties(filtered);
        
        // Store globally
        window.transactiesData = filtered;
        
    } catch (error) {
        console.error('Fout bij laden transacties:', error);
        container.innerHTML = `
            <div class="empty-state">
                <h3>Fout bij laden</h3>
                <p>${error.message}</p>
            </div>
        `;
    }
}

function filterTransactionsByPeriod(transactions, period) {
    if (!period) {
        console.log('Geen periode geselecteerd, toon alle transacties');
        return transactions;
    }
    
    console.log(`Filteren op periode: ${period}`);
    
    if (period.includes('-Q')) {
        // Quarter format
        const [year, quarter] = period.split('-Q');
        const q = parseInt(quarter);
        const quarterMonths = {
            1: ['01', '02', '03'],
            2: ['04', '05', '06'],
            3: ['07', '08', '09'],
            4: ['10', '11', '12']
        };
        const months = quarterMonths[q];
        
        console.log(`Kwartaal ${q} van ${year}, maanden: ${months.join(', ')}`);
        
        const filtered = transactions.filter(t => {
            if (!t.date) {
                console.log('Transactie zonder datum:', t);
                return false;
            }
            const transMonth = t.date.substring(5, 7);
            const transYear = t.date.substring(0, 4);
            const matches = transYear === year && months.includes(transMonth);
            if (!matches) {
                console.log(`Transactie ${t.id} valt buiten periode: ${t.date} (${transYear}-${transMonth})`);
            }
            return matches;
        });
        
        console.log(`Kwartaal filter resultaat: ${filtered.length} transacties`);
        return filtered;
    } else {
        // Month format (e.g., "2025-10")
        console.log(`Maand filter: ${period}`);
        const filtered = transactions.filter(t => {
            if (!t.date) {
                console.log('Transactie zonder datum:', t);
                return false;
            }
            const matches = t.date.startsWith(period);
            if (!matches) {
                console.log(`Transactie ${t.id} valt buiten periode: ${t.date} (gezocht: ${period})`);
            }
            return matches;
        });
        
        console.log(`Maand filter resultaat: ${filtered.length} transacties`);
        return filtered;
    }
}

function renderTransacties(transactions) {
    const container = document.getElementById('transacties-lijst');
    
    if (!transactions || transactions.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>Geen transacties gevonden</h3>
                <p>Geen transacties voor deze periode</p>
            </div>
        `;
        return;
    }
    
    // Show summary
    const totalCount = transactions.length;
    const linkedCount = transactions.filter(t => t.invoice_id).length;
    const openCount = totalCount - linkedCount;
    
    // Table HTML
    const tableHTML = `
        <div style="margin-bottom: 20px; padding: 16px; background: var(--dark-bg); border-radius: 8px; border: 1px solid var(--card-border);">
            <div style="display: flex; gap: 24px; font-size: 14px;">
                <span><strong>Totaal:</strong> ${totalCount} transacties</span>
                <span style="color: var(--success);"><strong>Gekoppeld:</strong> ${linkedCount}</span>
                <span style="color: var(--warning);"><strong>Open:</strong> ${openCount}</span>
            </div>
        </div>
        <div id="bulk-actions-bar" style="display: none; margin-bottom: 16px; padding: 12px; background: var(--dark-bg); border-radius: 8px; border: 1px solid var(--card-border);">
            <div style="display: flex; align-items: center; gap: 16px; flex-wrap: wrap;">
                <span id="bulk-selection-count" style="font-weight: 600; color: var(--primary);">0 transacties geselecteerd</span>
                <select id="bulk-ledger-select" class="ledger-select" style="padding: 6px 12px; border-radius: 4px; font-size: 13px; min-width: 180px;">
                    <option value="">-- Selecteer Grootboek --</option>
                    <option value="7015">7015 - Inkopen 21%</option>
                    <option value="4205">4205 - Klein materiaal</option>
                    <option value="4310">4310 - Brandstof</option>
                    <option value="4320">4320 - Onderhoud auto</option>
                    <option value="4330">4330 - Verzekering auto</option>
                    <option value="4340">4340 - Wegenbelasting</option>
                    <option value="4410">4410 - Telefoon</option>
                    <option value="4420">4420 - Abonnementen</option>
                    <option value="4470">4470 - Accountant</option>
                    <option value="4520">4520 - Bankkosten</option>
                    <option value="710">710 - Privé</option>
                    <option value="900">900 - Lease</option>
                    <option value="910">910 - Rente lease</option>
                    <option value="4490">4490 - Overig</option>
                    <option value="8000">8000 - Omzet 21%</option>
                    <option value="8015">8015 - Omzet 9%</option>
                    <option value="8020">8020 - Omzet verlegd / BTW Verlegd</option>
                    <option value="8030">8030 - Werk</option>
                    <option value="8040">8040 - Werk BTW Verlegd</option>
                    <option value="8050">8050 - Derden</option>
                </select>
                <button class="btn-action" id="bulk-apply-ledger-btn" onclick="applyBulkLedger()" style="padding: 6px 16px;">
                    ✅ Toepassen op Geselecteerde
                </button>
                <button class="btn" onclick="clearBulkSelection()" style="padding: 6px 16px; background: #6c757d; color: white; border: none; border-radius: 4px; cursor: pointer;">
                    ❌ Deselecteer Alles
                </button>
            </div>
        </div>
        <table class="invoices-table">
            <thead>
                <tr>
                    <th style="width: 40px;">
                        <input type="checkbox" id="select-all-transactions" onchange="toggleSelectAllTransactions(this.checked)" style="cursor: pointer;">
                    </th>
                    <th>Bedrijfsnaam</th>
                    <th>Type</th>
                    <th>Bedrag</th>
                    <th>Status</th>
                    <th>Factuur</th>
                    <th>Grootboek</th>
                    <th>Acties</th>
                    <th>Info</th>
                </tr>
            </thead>
            <tbody>
                ${renderTransactionRows(transactions)}
            </tbody>
        </table>
    `;
    
    container.innerHTML = tableHTML;
}

function renderTransactionRows(transactions) {
    if (!transactions || transactions.length === 0) {
        return '<tr><td colspan="9" style="text-align: center; padding: 40px; color: var(--text-secondary);">Geen transacties gevonden</td></tr>';
    }
    
    return transactions.map(trans => {
        const isLinked = trans.invoice_id && trans.invoices;
        const invoice = trans.invoices;
        const isDebit = trans.amount < 0;
        const amount = Math.abs(parseFloat(trans.amount) || 0);
        // Use transaction's own ledger_account if available, otherwise use invoice's ledger_account
        const ledgerAccount = trans.ledger_account || invoice?.ledger_account || '';
        
        return `
            <tr data-id="${trans.id}">
                <td style="text-align: center;">
                    <input type="checkbox" class="transaction-checkbox" data-transaction-id="${trans.id}" onchange="updateBulkSelection()" style="cursor: pointer;">
                </td>
                <td>
                    <div style="font-weight: 500;">${trans.name || '-'}</div>
                    <small style="color: var(--text-secondary); font-size: 11px;">${formatDate(trans.date)}</small>
                    ${trans.factuurnummer || (isLinked && invoice?.invoice_number) ? `
                        <small style="color: var(--text-secondary); font-size: 10px; display: block; margin-top: 2px;">
                            Factuur: ${trans.factuurnummer || invoice?.invoice_number || '-'}
                        </small>
                    ` : ''}
                </td>
                <td>
                    <span class="badge ${isDebit ? 'badge-danger' : 'badge-success'}">
                        ${isDebit ? 'Debet' : 'Credit'}
                    </span>
                </td>
                <td style="font-weight: 600; color: ${isDebit ? 'var(--danger)' : 'var(--success)'};">
                    ${isDebit ? '-' : '+'}€ ${amount.toFixed(2)}
                </td>
                <td>
                    ${isLinked ? `
                        <span class="badge badge-success">Gekoppeld</span>
                    ` : `
                        <span class="badge badge-danger">Open</span>
                    `}
                </td>
                <td>
                    ${isLinked ? `
                        <div style="font-size: 12px;">
                            <div>${invoice.company || 'Onbekend'}</div>
                            <small style="color: var(--text-secondary);">${invoice.invoice_number || '-'}</small>
                        </div>
                    ` : `
                        <button class="btn-icon" onclick="openKoppelDialog('${trans.id}')" title="Koppel Factuur" style="font-size: 14px; padding: 4px 8px;">
                            🔗 Koppel
                        </button>
                    `}
                </td>
                <td>
                    <div style="display: flex; align-items: center; gap: 4px; flex-wrap: nowrap; white-space: nowrap;">
                        <select class="ledger-select" 
                                data-transaction-id="${trans.id}" 
                                ${isLinked ? `data-invoice-id="${invoice.id}"` : ''}
                                onchange="updateTransactionLedgerDirect('${trans.id}', ${isLinked ? `'${invoice.id}'` : 'null'}, this.value)" 
                                style="padding: 4px 8px; border-radius: 4px; border: 1px solid var(--card-border); font-size: 12px; min-width: 150px; flex-shrink: 0;">
                            <option value="">-- Grootboek --</option>
                            <option value="7015" ${ledgerAccount === '7015' ? 'selected' : ''}>7015 - Inkopen 21%</option>
                            <option value="4205" ${ledgerAccount === '4205' ? 'selected' : ''}>4205 - Klein materiaal</option>
                            <option value="4310" ${ledgerAccount === '4310' ? 'selected' : ''}>4310 - Brandstof</option>
                            <option value="4320" ${ledgerAccount === '4320' ? 'selected' : ''}>4320 - Onderhoud auto</option>
                            <option value="4330" ${ledgerAccount === '4330' ? 'selected' : ''}>4330 - Verzekering auto</option>
                            <option value="4340" ${ledgerAccount === '4340' ? 'selected' : ''}>4340 - Wegenbelasting</option>
                            <option value="4410" ${ledgerAccount === '4410' ? 'selected' : ''}>4410 - Telefoon</option>
                            <option value="4420" ${ledgerAccount === '4420' ? 'selected' : ''}>4420 - Abonnementen</option>
                            <option value="4470" ${ledgerAccount === '4470' ? 'selected' : ''}>4470 - Accountant</option>
                            <option value="4520" ${ledgerAccount === '4520' ? 'selected' : ''}>4520 - Bankkosten</option>
                            <option value="710" ${ledgerAccount === '710' ? 'selected' : ''}>710 - Privé</option>
                            <option value="900" ${ledgerAccount === '900' ? 'selected' : ''}>900 - Lease</option>
                            <option value="910" ${ledgerAccount === '910' ? 'selected' : ''}>910 - Rente lease</option>
                            <option value="4490" ${ledgerAccount === '4490' ? 'selected' : ''}>4490 - Overig</option>
                            <option value="8000" ${ledgerAccount === '8000' ? 'selected' : ''}>8000 - Omzet 21%</option>
                            <option value="8015" ${ledgerAccount === '8015' ? 'selected' : ''}>8015 - Omzet 9%</option>
                            <option value="8020" ${ledgerAccount === '8020' ? 'selected' : ''}>8020 - Omzet verlegd / BTW Verlegd</option>
                            <option value="8030" ${ledgerAccount === '8030' ? 'selected' : ''}>8030 - Werk</option>
                            <option value="8040" ${ledgerAccount === '8040' ? 'selected' : ''}>8040 - Werk BTW Verlegd</option>
                            <option value="8050" ${ledgerAccount === '8050' ? 'selected' : ''}>8050 - Derden</option>
                        </select>
                    </div>
                </td>
                <td>
                    <div class="actions-dropdown">
                        <button class="actions-dropdown-btn" onclick="toggleActionsDropdown(event, 'actions-${trans.id}')" title="Acties">
                            ⋮
                        </button>
                        <div class="actions-dropdown-menu" id="actions-${trans.id}">
                            ${isLinked ? `
                                <button class="actions-dropdown-item" onclick="openSplitsDialog('${invoice.id}'); closeActionsDropdown('actions-${trans.id}');">
                                    ✂️ Splits Factuur
                                </button>
                                <button class="actions-dropdown-item" onclick="downloadInvoice('${invoice.processed_filename || invoice.file_path || ''}'); closeActionsDropdown('actions-${trans.id}');">
                                    📥 Download Factuur
                                </button>
                            ` : ''}
                            <button class="actions-dropdown-item" onclick="openKoppelDialog('${trans.id}'${isLinked ? `, '${invoice.id}'` : ''}); closeActionsDropdown('actions-${trans.id}');">
                                ${isLinked ? '✏️ Wijzig Koppeling' : '🔗 Koppel Factuur'}
                            </button>
                        </div>
                    </div>
                </td>
                <td>
                    <button class="btn-icon" onclick="showTransactionInfo('${trans.id}')" title="Toon volledige CSV informatie">
                        ℹ️
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

// Bulk selection functions
function toggleSelectAllTransactions(checked) {
    const checkboxes = document.querySelectorAll('.transaction-checkbox');
    checkboxes.forEach(cb => {
        cb.checked = checked;
    });
    updateBulkSelection();
}

function updateBulkSelection() {
    const checkboxes = document.querySelectorAll('.transaction-checkbox:checked');
    const count = checkboxes.length;
    const bulkBar = document.getElementById('bulk-actions-bar');
    const countSpan = document.getElementById('bulk-selection-count');
    
    if (count > 0) {
        if (bulkBar) bulkBar.style.display = 'block';
        if (countSpan) countSpan.textContent = `${count} transactie${count !== 1 ? 's' : ''} geselecteerd`;
    } else {
        if (bulkBar) bulkBar.style.display = 'none';
    }
    
    // Update select-all checkbox state
    const selectAll = document.getElementById('select-all-transactions');
    if (selectAll) {
        const allCheckboxes = document.querySelectorAll('.transaction-checkbox');
        selectAll.checked = allCheckboxes.length > 0 && checkboxes.length === allCheckboxes.length;
        selectAll.indeterminate = checkboxes.length > 0 && checkboxes.length < allCheckboxes.length;
    }
}

function clearBulkSelection() {
    const checkboxes = document.querySelectorAll('.transaction-checkbox');
    checkboxes.forEach(cb => {
        cb.checked = false;
    });
    const selectAll = document.getElementById('select-all-transactions');
    if (selectAll) {
        selectAll.checked = false;
        selectAll.indeterminate = false;
    }
    updateBulkSelection();
}

async function applyBulkLedger() {
    const checkboxes = document.querySelectorAll('.transaction-checkbox:checked');
    const ledgerSelect = document.getElementById('bulk-ledger-select');
    
    if (!ledgerSelect) {
        alert('Grootboek selector niet gevonden');
        return;
    }
    
    const ledgerAccount = ledgerSelect.value;
    
    if (checkboxes.length === 0) {
        alert('Selecteer eerst transacties');
        return;
    }
    
    if (!ledgerAccount) {
        alert('Selecteer eerst een grootboek account');
        return;
    }
    
    const confirmMsg = `Weet je zeker dat je grootboek "${ledgerSelect.options[ledgerSelect.selectedIndex].text}" wilt toewijzen aan ${checkboxes.length} transactie${checkboxes.length !== 1 ? 's' : ''}?`;
    if (!confirm(confirmMsg)) {
        return;
    }
    
    const btn = document.getElementById('bulk-apply-ledger-btn');
    if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳ Bezig...';
    }
    
    const transactionIds = Array.from(checkboxes).map(cb => cb.dataset.transactionId);
    let successCount = 0;
    let errorCount = 0;
    
    try {
        // Update all transactions in bulk
        for (const transactionId of transactionIds) {
            try {
                const { error } = await db
                    .from('bank_transactions')
                    .update({ ledger_account: ledgerAccount })
                    .eq('id', transactionId);
                
                if (error) {
                    console.error(`Fout bij transactie ${transactionId}:`, error);
                    errorCount++;
                } else {
                    successCount++;
                }
            } catch (error) {
                console.error(`Fout bij transactie ${transactionId}:`, error);
                errorCount++;
            }
        }
        
        if (successCount > 0) {
            alert(`✓ Grootboek toegewezen aan ${successCount} transactie${successCount !== 1 ? 's' : ''}${errorCount > 0 ? `\n❌ ${errorCount} fout${errorCount !== 1 ? 'en' : ''}` : ''}`);
            clearBulkSelection();
            loadTransacties();
        } else {
            alert(`❌ Fout: Kon grootboek niet toewijzen aan de geselecteerde transacties`);
        }
        
    } catch (error) {
        console.error('Bulk update error:', error);
        alert('Fout bij bulk update: ' + error.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = '✅ Toepassen op Geselecteerde';
        }
    }
}

// Splits dialog functions
async function openSplitsDialog(invoiceId) {
    // Clean up ID if it's a string with quotes
    if (typeof invoiceId === 'string') {
        invoiceId = invoiceId.replace(/'/g, '');
    }
    
    // Get invoice
    const { data: invoice } = await db
        .from('invoices')
        .select('*')
        .eq('id', invoiceId)
        .single();
    
    if (!invoice) {
        alert('Factuur niet gevonden');
        return;
    }
    
    // Get existing invoice_lines if any
    const { data: existingLines } = await db
        .from('invoice_lines')
        .select('*')
        .eq('invoice_id', invoiceId)
        .order('line_number', { ascending: true });
    
    // Calculate total amount
    const totalAmount = parseFloat(invoice.amount_total) || 0;
    const totalBtw = parseFloat(invoice.btw_amount) || 0;
    const totalNet = parseFloat(invoice.amount_net) || 0;
    
    // Initialize split lines: if existing lines exist, use those, otherwise create one default line
    let splitLines = [];
    if (existingLines && existingLines.length > 0) {
        splitLines = existingLines.map(line => ({
            id: line.id,
            ledger_account: line.ledger_account || '',
            ledger_description: line.ledger_description || '',
            amount_net: parseFloat(line.amount_net) || 0,
            btw_amount: parseFloat(line.btw_amount) || 0,
            btw_percentage: parseInt(line.btw_percentage) || 0,
            amount_total: parseFloat(line.amount_total) || 0,
            line_description: line.line_description || '',
            line_number: line.line_number || 1
        }));
    } else {
        // Start with one default line
        // Calculate BTW based on 21% default instead of invoice BTW percentage
        const defaultBtwPercentage = 21;
        let calculatedNet = totalAmount;
        let calculatedBtw = 0;
        
        if (defaultBtwPercentage > 0 && totalAmount > 0) {
            calculatedNet = totalAmount / (1 + defaultBtwPercentage / 100);
            calculatedBtw = totalAmount - calculatedNet;
        }
        
        splitLines = [{
            id: null,
            ledger_account: invoice.ledger_account || '',
            ledger_description: invoice.ledger_description || '',
            amount_net: Math.round(calculatedNet * 100) / 100,
            btw_amount: Math.round(calculatedBtw * 100) / 100,
            btw_percentage: defaultBtwPercentage,
            amount_total: totalAmount,
            line_description: '',
            line_number: 1
        }];
    }
    
    // Create dialog
    const dialog = document.createElement('div');
    dialog.className = 'koppel-dialog';
    dialog.id = 'splits-dialog';
    dialog.innerHTML = `
        <div class="koppel-dialog-content" style="max-width: 900px;">
            <div class="koppel-dialog-header">
                <h3>Factuur Splitsen</h3>
                <p>${invoice.company || 'Onbekend'} - Factuur ${invoice.invoice_number || '-'} - Totaal: € ${totalAmount.toFixed(2)}</p>
            </div>
            <div style="margin: 20px 0; padding: 15px; background: #f8f9fa; border-radius: 8px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                    <strong>Totaal bedrag factuur:</strong>
                    <strong>€ ${totalAmount.toFixed(2)}</strong>
                </div>
                <div style="display: flex; justify-content: space-between;">
                    <span>Totaal gesplitste bedragen:</span>
                    <strong id="splits-total" style="color: ${splitLines.reduce((sum, line) => sum + (line.amount_total || 0), 0).toFixed(2) === totalAmount.toFixed(2) ? '#28a745' : '#dc3545'}">
                        € ${splitLines.reduce((sum, line) => sum + (line.amount_total || 0), 0).toFixed(2)}
                    </strong>
                </div>
                <div id="splits-error" style="margin-top: 10px; color: #dc3545; font-size: 12px; display: none;"></div>
            </div>
            <div id="splits-lines-container" style="margin: 20px 0; max-height: 400px; overflow-y: auto;">
                ${renderSplitLines(splitLines)}
            </div>
            <div style="margin: 15px 0; display: flex; gap: 10px;">
                <button class="btn-action" onclick="addSplitLine()" style="flex: 1;">
                    ➕ Voeg Regel Toe
                </button>
                <button class="btn-action" onclick="fillRemainingAmount()" style="flex: 1; background: #6c757d;">
                    🔄 Vul Rest
                </button>
            </div>
            <div class="koppel-dialog-actions">
                <button class="btn-logout" onclick="closeSplitsDialog()">Annuleren</button>
                <button class="btn-action" id="bevestig-splits-btn" onclick="bevestigSplits('${invoiceId}')">
                    💾 Opslaan
                </button>
            </div>
        </div>
    `;
    
    document.body.appendChild(dialog);
    window.currentSplitsInvoiceId = invoiceId;
    window.currentSplitsInvoice = invoice; // Store invoice data for validation
    window.splitLines = splitLines;
    
    // Close on click outside
    dialog.addEventListener('click', (e) => {
        if (e.target === dialog) {
            closeSplitsDialog();
        }
    });
}

function renderSplitLines(lines) {
    if (!lines || lines.length === 0) {
        return '<p style="text-align: center; color: var(--text-secondary); padding: 20px;">Geen regels toegevoegd</p>';
    }
    
    return lines.map((line, index) => `
        <div class="split-line-row" data-index="${index}" style="display: grid; grid-template-columns: 2fr 1fr 1fr 1fr auto; gap: 10px; align-items: center; padding: 15px; margin-bottom: 10px; background: white; border: 1px solid #ddd; border-radius: 8px;">
            <div>
                <label style="display: block; font-size: 11px; color: #666; margin-bottom: 4px;">Grootboek</label>
                <select class="split-ledger-select" data-index="${index}" onchange="updateSplitLine(${index}, 'ledger_account', this.value)" style="width: 100%; padding: 6px; border: 1px solid #ddd; border-radius: 4px; background: white; color: #000;">
                    <option value="">-- Kies --</option>
                    ${generateLedgerOptionsHtml(line.ledger_account || '')}
                </select>
            </div>
            <div>
                <label style="display: block; font-size: 11px; color: #666; margin-bottom: 4px;">Bedrag incl. BTW</label>
                <input type="number" step="0.01" class="split-amount-input" data-index="${index}" 
                       value="${(line.amount_total || 0).toFixed(2)}" 
                       onchange="updateSplitLineAmount(${index}, this.value)"
                       style="width: 100%; padding: 6px; border: 1px solid #ddd; border-radius: 4px;">
            </div>
            <div>
                <label style="display: block; font-size: 11px; color: #666; margin-bottom: 4px;">BTW %</label>
                <select class="split-btw-percentage-input" data-index="${index}" 
                        onchange="updateSplitLineBTW(${index}, this.value)"
                        style="width: 100%; padding: 6px; border: 1px solid #ddd; border-radius: 4px; background: white; color: #000;">
                    <option value="0" ${(line.btw_percentage || 0) == 0 ? 'selected' : ''}>BTW vrij (0%)</option>
                    <option value="9" ${(line.btw_percentage || 0) == 9 ? 'selected' : ''}>BTW 9%</option>
                    <option value="21" ${(line.btw_percentage || 0) == 21 ? 'selected' : ''}>BTW 21%</option>
                </select>
            </div>
            <div>
                <label style="display: block; font-size: 11px; color: #666; margin-bottom: 4px;">BTW Bedrag</label>
                <input type="number" step="0.01" class="split-btw-amount-input" data-index="${index}" 
                       value="${(line.btw_amount || 0).toFixed(2)}" 
                       readonly
                       style="width: 100%; padding: 6px; border: 1px solid #ddd; border-radius: 4px; background: #f5f5f5;">
            </div>
            <div>
                ${lines.length > 1 ? `<button class="btn-icon" onclick="removeSplitLine(${index})" title="Verwijder regel" style="font-size: 18px; padding: 8px; background: #dc3545; color: white; border: none; border-radius: 4px; cursor: pointer;">🗑️</button>` : ''}
            </div>
        </div>
    `).join('');
}

function addSplitLine() {
    if (!window.splitLines) {
        window.splitLines = [];
    }
    
    // Default BTW percentage is 21%
    const defaultBtwPercentage = 21;
    
    const newLine = {
        id: null,
        ledger_account: '',
        ledger_description: '',
        amount_net: 0,
        btw_amount: 0,
        btw_percentage: defaultBtwPercentage,
        amount_total: 0,
        line_description: '',
        line_number: window.splitLines.length + 1
    };
    
    window.splitLines.push(newLine);
    updateSplitsDialog();
}

function removeSplitLine(index) {
    if (!window.splitLines || window.splitLines.length <= 1) {
        alert('Je moet minimaal 1 regel behouden');
        return;
    }
    
    window.splitLines.splice(index, 1);
    // Renumber lines
    window.splitLines.forEach((line, i) => {
        line.line_number = i + 1;
    });
    updateSplitsDialog();
}

function updateSplitLine(index, field, value) {
    if (!window.splitLines || !window.splitLines[index]) return;
    
    window.splitLines[index][field] = value;
    
    // If ledger_account changed, update description
    if (field === 'ledger_account') {
        const ledgerAccounts = {
            '7015': 'Inkopen 21%',
            '4205': 'Klein materiaal',
            '4310': 'Brandstof',
            '4320': 'Onderhoud auto',
            '4330': 'Verzekering auto',
            '4340': 'Wegenbelasting',
            '4410': 'Telefoon',
            '4420': 'Abonnementen',
            '4470': 'Accountant',
            '4520': 'Bankkosten',
            '710': 'Privé',
            '900': 'Lease',
            '910': 'Rente lease',
            '4490': 'Overig',
            '8000': 'Omzet 21%',
            '8015': 'Omzet 9%',
            '8020': 'Omzet verlegd / BTW Verlegd',
            '8030': 'Werk',
            '8040': 'Werk BTW Verlegd',
            '8050': 'Derden'
        };
        window.splitLines[index].ledger_description = ledgerAccounts[value] || '';
    }
}

function updateSplitLineAmount(index, amountTotal) {
    if (!window.splitLines || !window.splitLines[index]) return;
    
    const amount = parseFloat(amountTotal) || 0;
    const btwPercentage = parseInt(window.splitLines[index].btw_percentage) || 0;
    
    // Calculate BTW and net amount based on percentage
    let btwAmount = 0;
    let netAmount = 0;
    
    if (btwPercentage > 0) {
        // Amount incl BTW = net + BTW
        // BTW = net * (btwPercentage / 100)
        // Amount incl BTW = net + (net * btwPercentage / 100) = net * (1 + btwPercentage / 100)
        // net = Amount incl BTW / (1 + btwPercentage / 100)
        netAmount = amount / (1 + btwPercentage / 100);
        btwAmount = amount - netAmount;
    } else {
        netAmount = amount;
        btwAmount = 0;
    }
    
    window.splitLines[index].amount_total = Math.round(amount * 100) / 100;
    window.splitLines[index].amount_net = Math.round(netAmount * 100) / 100;
    window.splitLines[index].btw_amount = Math.round(btwAmount * 100) / 100;
    
    updateSplitsDialog();
}

function updateSplitLineBTW(index, btwPercentage) {
    if (!window.splitLines || !window.splitLines[index]) return;
    
    const percentage = parseInt(btwPercentage) || 0;
    window.splitLines[index].btw_percentage = percentage;
    
    // Recalculate based on total amount
    const amountTotal = parseFloat(window.splitLines[index].amount_total) || 0;
    updateSplitLineAmount(index, amountTotal);
}

function updateSplitsDialog() {
    const container = document.getElementById('splits-lines-container');
    if (!container) return;
    
    container.innerHTML = renderSplitLines(window.splitLines);
    
    // Update total
    const totalInput = window.splitLines.reduce((sum, line) => sum + (line.amount_total || 0), 0);
    const invoice = window.currentSplitsInvoice;
    const invoiceTotal = invoice ? (parseFloat(invoice.amount_total) || 0) : 0;
    
    const totalElement = document.getElementById('splits-total');
    const errorElement = document.getElementById('splits-error');
    
    if (totalElement) {
        totalElement.textContent = `€ ${totalInput.toFixed(2)}`;
        const difference = Math.abs(totalInput - invoiceTotal);
        
        if (difference < 0.01) {
            totalElement.style.color = '#28a745';
            if (errorElement) errorElement.style.display = 'none';
        } else {
            totalElement.style.color = '#dc3545';
            if (errorElement) {
                errorElement.style.display = 'block';
                errorElement.textContent = `⚠️ Verschil: € ${difference.toFixed(2)}. Totaal moet exact overeenkomen met factuurbedrag.`;
            }
        }
    }
}

function fillRemainingAmount() {
    if (!window.splitLines || window.splitLines.length === 0) {
        alert('Voeg eerst een regel toe');
        return;
    }
    
    const invoice = window.currentSplitsInvoice;
    if (!invoice) {
        alert('Factuur informatie niet gevonden');
        return;
    }
    
    const invoiceTotal = parseFloat(invoice.amount_total) || 0;
    const currentTotal = window.splitLines.reduce((sum, line) => sum + (parseFloat(line.amount_total) || 0), 0);
    const remaining = invoiceTotal - currentTotal;
    
    if (Math.abs(remaining) < 0.01) {
        alert('Geen resterend bedrag - totaal is al compleet');
        return;
    }
    
    // Find the first line with amount_total = 0 or the last line
    let targetLineIndex = -1;
    
    // First, try to find a line with amount_total = 0
    for (let i = 0; i < window.splitLines.length; i++) {
        if (!window.splitLines[i].amount_total || window.splitLines[i].amount_total === 0) {
            targetLineIndex = i;
            break;
        }
    }
    
    // If no empty line found, use the last line
    if (targetLineIndex === -1) {
        targetLineIndex = window.splitLines.length - 1;
    }
    
    const targetLine = window.splitLines[targetLineIndex];
    
    // Set the remaining amount
    updateSplitLineAmount(targetLineIndex, remaining.toFixed(2));
    
    // If BTW percentage was 0, set it to 21% as default
    if (!targetLine.btw_percentage || targetLine.btw_percentage === 0) {
        updateSplitLineBTW(targetLineIndex, 21);
    }
}

async function bevestigSplits(invoiceId) {
    if (!window.splitLines || window.splitLines.length === 0) {
        alert('Voeg minimaal 1 regel toe');
        return;
    }
    
    // Clean up ID
    if (typeof invoiceId === 'string') {
        invoiceId = invoiceId.replace(/'/g, '');
    }
    
    // Validate totals - use stored invoice or fetch from database
    let invoice = window.currentSplitsInvoice;
    if (!invoice || String(invoice.id) !== String(invoiceId)) {
        // Fetch invoice from database
        const { data: fetchedInvoice, error: fetchError } = await db
            .from('invoices')
            .select('*')
            .eq('id', invoiceId)
            .single();
        
        if (fetchError || !fetchedInvoice) {
            alert('Factuur niet gevonden');
            return;
        }
        invoice = fetchedInvoice;
    }
    
    const invoiceTotal = parseFloat(invoice.amount_total) || 0;
    const splitTotal = window.splitLines.reduce((sum, line) => sum + (line.amount_total || 0), 0);
    const difference = Math.abs(splitTotal - invoiceTotal);
    
    if (difference > 0.01) {
        alert(`Totaal bedrag komt niet overeen!\n\nFactuur totaal: € ${invoiceTotal.toFixed(2)}\nGesplitste totaal: € ${splitTotal.toFixed(2)}\nVerschil: € ${difference.toFixed(2)}\n\nZorg dat de totale bedragen exact overeenkomen.`);
        return;
    }
    
    // Validate all lines have ledger_account
    const invalidLines = window.splitLines.filter(line => !line.ledger_account || line.ledger_account.trim() === '');
    if (invalidLines.length > 0) {
        alert(`Sommige regels hebben geen grootboek account. Vul voor alle regels een grootboek account in.`);
        return;
    }
    
    try {
        // First, delete existing invoice_lines for this invoice
        const { error: deleteError } = await db
            .from('invoice_lines')
            .delete()
            .eq('invoice_id', invoiceId);
        
        if (deleteError) {
            console.error('Error deleting existing invoice lines:', deleteError);
            // Continue anyway - maybe there are no existing lines
        }
        
        // Insert new invoice_lines
        const linesToInsert = window.splitLines.map((line, index) => ({
            invoice_id: invoiceId,
            ledger_account: line.ledger_account,
            ledger_description: line.ledger_description || null,
            amount_net: line.amount_net,
            btw_amount: line.btw_amount || 0,
            btw_percentage: line.btw_percentage || 0,
            amount_total: line.amount_total,
            line_description: line.line_description || null,
            line_number: index + 1
        }));
        
        const { data: insertedLines, error: insertError } = await db
            .from('invoice_lines')
            .insert(linesToInsert)
            .select();
        
        if (insertError) {
            console.error('Error inserting invoice lines:', insertError);
            
            // Check if table doesn't exist
            if (insertError.code === 'PGRST204' || insertError.message?.includes('Could not find') || insertError.message?.includes('invoice_lines')) {
                alert('⚠️ invoice_lines tabel bestaat nog niet.\n\nVoer docs/invoice_lines_table.sql uit in Supabase SQL Editor om splitsing te activeren.');
                return;
            }
            
            throw insertError;
        }
        
        // Update main invoice ledger_account to first line's account
        if (window.splitLines.length > 0 && window.splitLines[0].ledger_account) {
            await db
                .from('invoices')
                .update({ 
                    ledger_account: window.splitLines[0].ledger_account,
                    ledger_description: window.splitLines[0].ledger_description || null
                })
                .eq('id', invoiceId);
        }
        
        alert(`✓ Factuur succesvol gesplitst in ${insertedLines.length} regels!`);
        closeSplitsDialog();
        
        // Reload invoices
        loadFacturen();
        
    } catch (error) {
        console.error('Error saving split:', error);
        alert('❌ Fout bij opslaan splitsing: ' + (error.message || 'Onbekende fout'));
    }
}

function closeSplitsDialog() {
    const dialog = document.getElementById('splits-dialog');
    if (dialog) {
        dialog.remove();
    }
    window.currentSplitsInvoiceId = null;
    window.currentSplitsInvoice = null;
    window.splitLines = null;
}

// Generate ledger account options HTML
function generateLedgerOptionsHtml(selectedValue = '') {
    const ledgerAccounts = [
        // Inkoop / Kosten
        { value: '7015', label: '7015 - Inkopen 21%' },
        { value: '4205', label: '4205 - Klein materiaal' },
        { value: '4310', label: '4310 - Brandstof' },
        { value: '4320', label: '4320 - Onderhoud auto' },
        { value: '4330', label: '4330 - Verzekering auto' },
        { value: '4340', label: '4340 - Wegenbelasting' },
        { value: '4410', label: '4410 - Telefoon' },
        { value: '4420', label: '4420 - Abonnementen' },
        { value: '4470', label: '4470 - Accountant' },
        { value: '4520', label: '4520 - Bankkosten' },
        { value: '710', label: '710 - Privé' },
        { value: '900', label: '900 - Lease' },
        { value: '910', label: '910 - Rente lease' },
        { value: '4490', label: '4490 - Overig' },
        // Verkoop / Omzet
        { value: '8000', label: '8000 - Omzet 21%' },
        { value: '8015', label: '8015 - Omzet 9%' },
        { value: '8020', label: '8020 - Omzet verlegd / BTW Verlegd' },
        { value: '8030', label: '8030 - Werk' },
        { value: '8040', label: '8040 - Werk BTW Verlegd' },
        { value: '8050', label: '8050 - Derden' }
    ];
    
    return ledgerAccounts.map(acc => 
        `<option value="${acc.value}" ${selectedValue === acc.value ? 'selected' : ''}>${acc.label}</option>`
    ).join('\n');
}

// Koppel dialog functions
async function openKoppelDialog(transactionId, currentInvoiceId = null) {
    // Clean up IDs if they're strings with quotes
    if (typeof transactionId === 'string') {
        transactionId = transactionId.replace(/'/g, '');
    }
    if (currentInvoiceId && typeof currentInvoiceId === 'string') {
        currentInvoiceId = currentInvoiceId.replace(/'/g, '');
    }
    
    // Get transaction
    const { data: transaction } = await db
        .from('bank_transactions')
        .select('*')
        .eq('id', transactionId)
        .single();
    
    if (!transaction) {
        alert('Transactie niet gevonden');
        return;
    }
    
    // Get unpaid invoices (or all if we're changing)
    const { data: invoices } = await db
        .from('invoices')
        .select('*')
        .order('invoice_date', { ascending: false });
    
    // Filter invoices that could match (similar amount, not already linked to another transaction)
    const possibleMatches = (invoices || []).filter(inv => {
        const amountMatch = Math.abs((parseFloat(inv.amount_total) || 0) - Math.abs(transaction.amount)) < 0.01;
        return amountMatch && (!inv.payment_date || inv.id === currentInvoiceId);
    });
    
    // Create dialog
    const dialog = document.createElement('div');
    dialog.className = 'koppel-dialog';
    dialog.innerHTML = `
        <div class="koppel-dialog-content">
            <div class="koppel-dialog-header">
                <h3>Koppel Transactie</h3>
                <p>${transaction.name} - € ${Math.abs(transaction.amount).toFixed(2)} op ${formatDate(transaction.date)}</p>
            </div>
            <div class="facturen-lijst-koppel" id="facturen-lijst-koppel">
                ${renderFacturenVoorKoppeling(possibleMatches, currentInvoiceId)}
            </div>
            <div class="koppel-dialog-actions">
                <button class="btn-logout" onclick="closeKoppelDialog()">Annuleren</button>
                <button class="btn-action" id="bevestig-koppeling-btn" onclick="bevestigKoppeling(${transactionId})">
                    Bevestig Koppeling
                </button>
            </div>
        </div>
    `;
    
    document.body.appendChild(dialog);
    window.currentKoppelTransactionId = transactionId;
    window.selectedInvoiceId = currentInvoiceId;
}

function renderFacturenVoorKoppeling(invoices, selectedId = null) {
    if (!invoices || invoices.length === 0) {
        return '<p style="text-align: center; color: var(--text-secondary); padding: 40px;">Geen geschikte facturen gevonden</p>';
    }
    
    return invoices.map(inv => `
        <div class="factuur-item-koppel ${selectedId === inv.id ? 'selected' : ''}" 
             onclick="selectFactuurVoorKoppeling(${inv.id})">
            <div class="factuur-item-koppel-header">
                <span class="factuur-item-koppel-naam">${inv.company || 'Onbekend'}</span>
                <span class="factuur-item-koppel-bedrag">€ ${(parseFloat(inv.amount_total) || 0).toFixed(2)}</span>
            </div>
            <div class="factuur-item-koppel-details">
                <span>Factuur: ${inv.invoice_number || '-'}</span>
                <span>Datum: ${formatDate(inv.invoice_date)}</span>
                <span>Type: ${inv.type || 'INKOOP'}</span>
            </div>
        </div>
    `).join('');
}

// Function to update ledger account directly on transaction (works with or without invoice)
async function updateTransactionLedgerDirect(transactionId, invoiceId, ledgerAccount) {
    try {
        // Update the transaction's ledger_account (always)
        const { error: transError } = await db
            .from('bank_transactions')
            .update({ ledger_account: ledgerAccount || null })
            .eq('id', transactionId);
        
        if (transError) {
            throw transError;
        }
        
        // If there's an invoice, also update the invoice's ledger_account
        if (invoiceId && invoiceId !== 'null') {
            const { error: invError } = await db
                .from('invoices')
                .update({ ledger_account: ledgerAccount || null })
                .eq('id', invoiceId);
            
            if (invError) {
                console.warn('Kon factuur grootboek niet bijwerken:', invError);
                // Don't throw, transaction update succeeded
            }
        }
        
        console.log(`Grootboek account bijgewerkt voor transactie ${transactionId}: ${ledgerAccount || 'geen'}`);
        
        // Reload transactions to show updated ledger account
        loadTransacties();
        
    } catch (error) {
        console.error('Fout bij bijwerken grootboek:', error);
        alert('Fout bij bijwerken grootboek: ' + error.message);
    }
}

// Function to update ledger account for a transaction's invoice (legacy, kept for compatibility)
async function updateTransactionLedger(transactionId, invoiceId, ledgerAccount) {
    // Use the new direct function
    await updateTransactionLedgerDirect(transactionId, invoiceId, ledgerAccount);
}

function selectFactuurVoorKoppeling(invoiceId) {
    window.selectedInvoiceId = invoiceId;
    
    // Update UI
    document.querySelectorAll('.factuur-item-koppel').forEach(item => {
        item.classList.remove('selected');
    });
    
    const selectedItem = document.querySelector(`[onclick="selectFactuurVoorKoppeling(${invoiceId})"]`);
    if (selectedItem) {
        selectedItem.classList.add('selected');
    }
}

async function bevestigKoppeling(transactionId) {
    const invoiceId = window.selectedInvoiceId;
    
    if (!invoiceId) {
        alert('Selecteer eerst een factuur');
        return;
    }
    
    const btn = document.getElementById('bevestig-koppeling-btn');
    btn.disabled = true;
    btn.textContent = '⏳ Koppelen...';
    
    try {
        // Get invoice to get payment date
        const { data: invoice } = await db
            .from('invoices')
            .select('*')
            .eq('id', invoiceId)
            .single();
        
        // Get transaction to get date
        const { data: transaction } = await db
            .from('bank_transactions')
            .select('*')
            .eq('id', transactionId)
            .single();
        
        // Update transaction with invoice_id
        const { error: transError } = await db
            .from('bank_transactions')
            .update({ invoice_id: invoiceId })
            .eq('id', transactionId);
        
        if (transError) throw transError;
        
        // Update invoice with payment_date
        const { error: invError } = await db
            .from('invoices')
            .update({ payment_date: transaction.date })
            .eq('id', invoiceId);
        
        if (invError && invError.code !== '42703') {
            // Ignore if column doesn't exist
            console.warn('Could not update payment_date:', invError);
        }
        
        // Rename file with transaction date
        await renameInvoiceFile(invoice, transaction.date);
        
        // Close dialog and reload
        closeKoppelDialog();
        loadTransacties();
        loadFacturen();
        loadDashboardData();
        
    } catch (error) {
        console.error('Koppeling error:', error);
        alert('Fout bij koppelen: ' + error.message);
        btn.disabled = false;
        btn.textContent = 'Bevestig Koppeling';
    }
}

function closeKoppelDialog() {
    const dialog = document.querySelector('.koppel-dialog');
    if (dialog) {
        dialog.remove();
    }
    window.currentKoppelTransactionId = null;
    window.selectedInvoiceId = null;
}

// Actions dropdown functions
function toggleActionsDropdown(event, dropdownId) {
    event.stopPropagation();
    
    // Close all other dropdowns
    document.querySelectorAll('.actions-dropdown-menu.show').forEach(menu => {
        if (menu.id !== dropdownId) {
            menu.classList.remove('show');
        }
    });
    
    // Toggle current dropdown
    const dropdown = document.getElementById(dropdownId);
    if (dropdown) {
        dropdown.classList.toggle('show');
    }
}

function closeActionsDropdown(dropdownId) {
    const dropdown = document.getElementById(dropdownId);
    if (dropdown) {
        dropdown.classList.remove('show');
    }
}

// Close dropdowns when clicking outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.actions-dropdown')) {
        document.querySelectorAll('.actions-dropdown-menu.show').forEach(menu => {
            menu.classList.remove('show');
        });
    }
});

// Show transaction info dialog with all CSV data
async function showTransactionInfo(transactionId) {
    // Clean up ID if it's a string with quotes
    if (typeof transactionId === 'string') {
        transactionId = transactionId.replace(/'/g, '');
    }
    
    // Get transaction from database or from window data
    let transaction = null;
    if (window.transactiesData) {
        transaction = window.transactiesData.find(t => t.id === transactionId);
    }
    
    if (!transaction) {
        // Fetch from database
        const { data } = await db
            .from('bank_transactions')
            .select('*')
            .eq('id', transactionId)
            .single();
        transaction = data;
    }
    
    if (!transaction) {
        alert('Transactie niet gevonden');
        return;
    }
    
    // Parse csv_data if it's a string
    let csvData = {};
    
    // Try to get csv_data from transaction
    if (transaction.csv_data) {
        if (typeof transaction.csv_data === 'string') {
            try {
                csvData = JSON.parse(transaction.csv_data);
            } catch (e) {
                console.warn('Kon csv_data niet parsen:', e);
                csvData = {};
            }
        } else if (typeof transaction.csv_data === 'object') {
            csvData = transaction.csv_data;
        }
    }
    
    // Fallback to original if csv_data is empty
    if (Object.keys(csvData).length === 0 && transaction.original) {
        csvData = transaction.original;
    }
    
    // Debug logging
    console.log('Transaction data:', {
        id: transaction.id,
        has_csv_data: !!transaction.csv_data,
        csv_data_type: typeof transaction.csv_data,
        csv_data_keys: Object.keys(csvData),
        csv_data_sample: Object.keys(csvData).slice(0, 5).reduce((acc, key) => {
            acc[key] = csvData[key];
            return acc;
        }, {})
    });
    
    // Define all possible CSV columns in order
    const csvColumns = [
        'IBAN/BBAN', 'Munt', 'BIC', 'Volgnr', 'Datum', 'Rentedatum', 'Bedrag', 'Saldo na trn',
        'Tegenrekening IBAN/BBAN', 'Naam tegenpartij', 'Naam uiteindelijke partij', 'Naam initirende partij',
        'BIC tegenpartij', 'Code', 'Batch ID', 'Transactiereferentie', 'Machtigingskenmerk',
        'Incassant ID', 'Betalingskenmerk', 'Omschrijving-1', 'Omschrijving-2', 'Omschrijving-3',
        'Reden retour', 'Oorspr bedrag', 'Oorspr munt', 'Koers'
    ];
    
    // Create dialog
    const dialog = document.createElement('div');
    dialog.className = 'koppel-dialog';
    dialog.innerHTML = `
        <div class="koppel-dialog-content" style="max-width: 800px; max-height: 90vh; overflow-y: auto;">
            <div class="koppel-dialog-header">
                <h3>Volledige CSV Informatie</h3>
                <p>Transactie: ${transaction.name || 'Onbekend'} - € ${Math.abs(transaction.amount || 0).toFixed(2)} op ${formatDate(transaction.date)}</p>
            </div>
            <div style="padding: 20px;">
                <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                    <thead>
                        <tr style="background: var(--dark-bg); border-bottom: 2px solid var(--card-border);">
                            <th style="padding: 12px; text-align: left; width: 40%;">Veld</th>
                            <th style="padding: 12px; text-align: left; width: 60%;">Waarde</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${csvColumns.map(col => {
                            // Try multiple variations of the column name
                            let value = '-';
                            
                            // Direct match
                            if (csvData[col]) {
                                value = csvData[col];
                            } else {
                                // Try lowercase
                                const lowerCol = col.toLowerCase();
                                for (const key in csvData) {
                                    if (key.toLowerCase() === lowerCol) {
                                        value = csvData[key];
                                        break;
                                    }
                                }
                            }
                            
                            // If still not found, try normalized matching
                            if (value === '-') {
                                const normalizedCol = col.replace(/[\/\s-]/g, '').toLowerCase();
                                for (const key in csvData) {
                                    const normalizedKey = key.replace(/[\/\s-]/g, '').toLowerCase();
                                    if (normalizedKey === normalizedCol) {
                                        value = csvData[key];
                                        break;
                                    }
                                }
                            }
                            
                            return `
                                <tr style="border-bottom: 1px solid var(--card-border);">
                                    <td style="padding: 10px; color: var(--text-secondary); font-weight: 600;">${col}</td>
                                    <td style="padding: 10px; color: var(--text-primary); font-family: ${col.includes('IBAN') || col.includes('BIC') ? 'monospace' : 'inherit'}; word-break: break-word;">${value || '-'}</td>
                                </tr>
                            `;
                        }).join('')}
                        ${Object.keys(csvData).filter(key => !csvColumns.includes(key) && !csvColumns.some(c => c.toLowerCase() === key.toLowerCase())).map(key => {
                            const value = csvData[key] || '-';
                            return `
                                <tr style="border-bottom: 1px solid var(--card-border);">
                                    <td style="padding: 10px; color: var(--text-secondary); font-weight: 600;">${key}</td>
                                    <td style="padding: 10px; color: var(--text-primary); word-break: break-word;">${value}</td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
            <div class="koppel-dialog-actions">
                <button class="btn-action" onclick="closeInfoDialog()">Sluiten</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(dialog);
    
    // Add click-outside handler to close dialog
    setTimeout(() => {
        const dialogContent = dialog.querySelector('.koppel-dialog-content');
        dialog.addEventListener('click', (e) => {
            // If click is on the dialog background (not the content), close it
            if (e.target === dialog || (dialogContent && !dialogContent.contains(e.target))) {
                closeInfoDialog();
            }
        });
    }, 100);
}

function closeInfoDialog() {
    const dialog = document.querySelector('.koppel-dialog');
    if (dialog) {
        dialog.remove();
    }
}

// Update CSV import to save transactions
async function saveTransactionsToDatabase(transactions, csvFilename) {
    try {
        // First, check which transactions already exist
        console.log(`Controleren op bestaande transacties voor CSV: ${csvFilename}`);
        
        // Get all existing transactions (check all, not just from this CSV)
        // This prevents duplicates even if CSV is uploaded multiple times
        const { data: allExistingTransactions, error: checkError } = await db
            .from('bank_transactions')
            .select('date, amount, name');
        
        if (checkError && checkError.code !== '42P01') {
            console.warn('Fout bij controleren bestaande transacties:', checkError);
        }
        
        // Create a set of existing transaction keys for quick lookup
        const existingKeys = new Set();
        if (allExistingTransactions && allExistingTransactions.length > 0) {
            allExistingTransactions.forEach(existing => {
                // Create unique key: date + amount + name (first 30 chars)
                // Round amount to 2 decimals to handle floating point issues
                const amountRounded = Math.round((parseFloat(existing.amount) || 0) * 100) / 100;
                const nameClean = (existing.name || '').trim().substring(0, 30).toLowerCase();
                const key = `${existing.date}_${amountRounded}_${nameClean}`;
                existingKeys.add(key);
            });
            console.log(`Gevonden ${allExistingTransactions.length} bestaande transacties in database`);
        }
        
        // Filter out duplicates
        const transactionsToSave = [];
        let duplicateCount = 0;
        
        transactions.forEach(t => {
            // Create unique key: date + amount + name (first 30 chars)
            // Round amount to 2 decimals to handle floating point issues
            const amountRounded = Math.round((parseFloat(t.amount) || 0) * 100) / 100;
            const nameClean = (t.name || '').trim().substring(0, 30).toLowerCase();
            const key = `${t.date}_${amountRounded}_${nameClean}`;
            
            if (existingKeys.has(key)) {
                duplicateCount++;
                console.log(`Duplicaat overgeslagen: ${t.date} - ${t.name} - €${t.amount}`);
            } else {
                transactionsToSave.push({
                    date: t.date,
                    amount: t.amount,
                    name: t.name,
                    description: t.description || (t.original ? JSON.stringify(t.original) : null),
                    csv_source: csvFilename,
                    tegenrekening_iban: t.tegenrekening_iban || null,
                    bic: t.bic || null,
                    factuurnummer: t.factuurnummer || null,
                    csv_data: t.csv_data ? JSON.stringify(t.csv_data) : null
                });
                existingKeys.add(key); // Add to set to prevent duplicates within same batch
            }
        });
        
        if (duplicateCount > 0) {
            console.log(`${duplicateCount} duplicaten overgeslagen`);
        }
        
        if (transactionsToSave.length === 0) {
            console.log('Alle transacties uit deze CSV bestaan al in de database');
            return { saved: 0, duplicates: duplicateCount, total: transactions.length };
        }
        
        console.log(`Opslaan van ${transactionsToSave.length} nieuwe transacties...`);
        
        const { error } = await db
            .from('bank_transactions')
            .insert(transactionsToSave);
        
        if (error) {
            // Table might not exist
            if (error.code === '42P01') {
                console.warn('bank_transactions table does not exist. Create it first in Supabase.');
                throw new Error('bank_transactions tabel bestaat niet. Maak deze eerst aan in Supabase.');
            }
            throw error;
        }
        
        console.log(`✓ ${transactionsToSave.length} transacties opgeslagen`);
        
        return { 
            saved: transactionsToSave.length, 
            duplicates: duplicateCount, 
            total: transactions.length 
        };
    } catch (error) {
        console.error('Save transactions error:', error);
        throw error;
    }
}

// ============================================
// INITIALIZE
// ============================================

// Wait for both Supabase library and DOM to be ready
function initializeApp() {
    // Check if Supabase is loaded
    if (typeof window.supabase === 'undefined') {
        console.warn('Waiting for Supabase library to load...');
        setTimeout(initializeApp, 100);
        return;
    }
    
    // Initialize Supabase
    if (!initSupabase()) {
        console.error('Failed to initialize Supabase');
        return;
    }
    
    // Initialize DOM elements
    initDOMElements();
    
    // Initialize transacties tab
    initTransactiesTab();
    
    // Check authentication
    checkAuth();
}

// Start initialization
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    // DOM is already ready
    initializeApp();
}