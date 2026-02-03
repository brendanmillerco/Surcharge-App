// Merchant Portal JavaScript

const API_BASE = '/api';
let authToken = localStorage.getItem('authToken');
let currentMerchant = null;
let apiKeyVisible = false;

// US States and Canadian Provinces
const US_STATES = [
    'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut',
    'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois',
    'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts',
    'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada',
    'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota',
    'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina',
    'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington',
    'West Virginia', 'Wisconsin', 'Wyoming'
];

const CA_PROVINCES = [
    'Alberta', 'British Columbia', 'Manitoba', 'New Brunswick', 'Newfoundland and Labrador',
    'Northwest Territories', 'Nova Scotia', 'Nunavut', 'Ontario', 'Prince Edward Island',
    'Quebec', 'Saskatchewan', 'Yukon'
];

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initAuthTabs();
    initPortalNav();
    initForms();
    populateJurisdictions('regCountry', 'regJurisdiction');
    populateJurisdictions('settingsCountry', 'settingsJurisdiction');
    loadPolicyVersion();

    if (authToken) {
        checkAuth();
    }
});

// Auth tab switching
function initAuthTabs() {
    document.querySelectorAll('[data-auth-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.authTab;
            document.querySelectorAll('[data-auth-tab]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            document.getElementById('loginForm').classList.toggle('hidden', tab !== 'login');
            document.getElementById('registerForm').classList.toggle('hidden', tab !== 'register');
        });
    });
}

// Portal navigation
function initPortalNav() {
    document.querySelectorAll('.portal-nav button').forEach(btn => {
        btn.addEventListener('click', () => {
            const section = btn.dataset.section;
            document.querySelectorAll('.portal-nav button').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            document.querySelectorAll('.portal-section').forEach(s => s.classList.add('hidden'));
            document.getElementById(`${section}Section`).classList.remove('hidden');

            // Load section data
            if (section === 'dashboard') loadDashboard();
            if (section === 'snippets') loadSnippets();
            if (section === 'transactions') loadTransactions();
            if (section === 'compliance') loadCompliance();
        });
    });
}

// Initialize forms
function initForms() {
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('registerForm').addEventListener('submit', handleRegister);
    document.getElementById('settingsForm').addEventListener('submit', handleSettings);

    document.getElementById('regCountry').addEventListener('change', () => {
        populateJurisdictions('regCountry', 'regJurisdiction');
    });

    document.getElementById('settingsCountry').addEventListener('change', () => {
        populateJurisdictions('settingsCountry', 'settingsJurisdiction');
    });
}

// Populate jurisdiction dropdown
function populateJurisdictions(countryId, jurisdictionId) {
    const country = document.getElementById(countryId).value;
    const select = document.getElementById(jurisdictionId);
    select.innerHTML = '';

    const jurisdictions = country === 'CA' ? CA_PROVINCES : US_STATES;
    jurisdictions.forEach(j => {
        const option = document.createElement('option');
        option.value = j;
        option.textContent = j;
        select.appendChild(option);
    });
}

// Load policy version
async function loadPolicyVersion() {
    try {
        const response = await fetch('/health');
        const data = await response.json();
        document.getElementById('footerPolicyVersion').textContent = data.policy_version;
    } catch (error) {
        console.error('Failed to load policy version');
    }
}

// Check authentication
async function checkAuth() {
    try {
        const response = await fetch(`${API_BASE}/merchant/me`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (response.ok) {
            const result = await response.json();
            currentMerchant = result.data;
            showPortal();
        } else {
            logout();
        }
    } catch (error) {
        logout();
    }
}

// Handle login
async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    try {
        const response = await fetch(`${API_BASE}/merchant/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const result = await response.json();

        if (result.success) {
            authToken = result.data.token;
            currentMerchant = result.data.merchant;
            localStorage.setItem('authToken', authToken);
            showPortal();
        } else {
            showError('loginError', result.error);
        }
    } catch (error) {
        showError('loginError', 'Login failed. Please try again.');
    }
}

// Handle registration
async function handleRegister(e) {
    e.preventDefault();

    const data = {
        email: document.getElementById('regEmail').value,
        password: document.getElementById('regPassword').value,
        business_name: document.getElementById('regBusinessName').value,
        country: document.getElementById('regCountry').value,
        jurisdiction: document.getElementById('regJurisdiction').value,
        mdr_pct: parseFloat(document.getElementById('regMdrPct').value),
        surcharge_pct: parseFloat(document.getElementById('regSurchargePct').value) || undefined
    };

    try {
        const response = await fetch(`${API_BASE}/merchant/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (result.success) {
            authToken = result.data.token;
            currentMerchant = result.data.merchant;
            localStorage.setItem('authToken', authToken);
            showPortal();
        } else {
            showError('registerError', result.error);
        }
    } catch (error) {
        showError('registerError', 'Registration failed. Please try again.');
    }
}

// Handle settings update
async function handleSettings(e) {
    e.preventDefault();

    const data = {
        business_name: document.getElementById('settingsBusinessName').value,
        country: document.getElementById('settingsCountry').value,
        jurisdiction: document.getElementById('settingsJurisdiction').value,
        mdr_pct: parseFloat(document.getElementById('settingsMdrPct').value),
        surcharge_pct: parseFloat(document.getElementById('settingsSurchargePct').value),
        surcharge_enabled: document.getElementById('settingsSurchargeEnabled').checked
    };

    try {
        const response = await fetch(`${API_BASE}/merchant/me`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (result.success) {
            currentMerchant = result.data;
            alert('Settings saved successfully!');
            loadDashboard();
        } else {
            alert('Failed to save settings: ' + result.error);
        }
    } catch (error) {
        alert('Failed to save settings');
    }
}

// Show portal
function showPortal() {
    document.getElementById('authSection').classList.add('hidden');
    document.getElementById('portalSection').classList.remove('hidden');

    document.getElementById('merchantName').textContent = currentMerchant.business_name;
    document.getElementById('merchantEmail').textContent = currentMerchant.email;

    populateSettings();
    loadDashboard();
}

// Logout
function logout() {
    authToken = null;
    currentMerchant = null;
    localStorage.removeItem('authToken');

    document.getElementById('authSection').classList.remove('hidden');
    document.getElementById('portalSection').classList.add('hidden');
}

// Populate settings form
function populateSettings() {
    document.getElementById('settingsBusinessName').value = currentMerchant.business_name;
    document.getElementById('settingsCountry').value = currentMerchant.country;
    populateJurisdictions('settingsCountry', 'settingsJurisdiction');
    document.getElementById('settingsJurisdiction').value = currentMerchant.jurisdiction;
    document.getElementById('settingsMdrPct').value = currentMerchant.mdr_pct;
    document.getElementById('settingsSurchargePct').value = currentMerchant.surcharge_pct || '';
    document.getElementById('settingsSurchargeEnabled').checked = currentMerchant.surcharge_enabled;
}

// Load dashboard
async function loadDashboard() {
    try {
        const response = await fetch(`${API_BASE}/merchant/dashboard`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        const result = await response.json();

        if (result.success) {
            const { stats, compliance } = result.data;

            // Update stats
            document.getElementById('statTodayCount').textContent = stats.today.total_transactions;
            document.getElementById('statTodaySurcharge').textContent = `$${stats.today.total_surcharge_amount.toFixed(2)} in surcharges`;

            document.getElementById('statMonthCount').textContent = stats.this_month.total_transactions;
            document.getElementById('statMonthSurcharge').textContent = `$${stats.this_month.total_surcharge_amount.toFixed(2)} in surcharges`;

            document.getElementById('statTotalSavings').textContent = `$${stats.savings_vs_absorbing.toFixed(2)}`;

            document.getElementById('statSurchargeRate').textContent = `${currentMerchant.surcharge_pct || 0}%`;
            document.getElementById('statEffectiveCap').textContent = `Cap: ${compliance.surcharge_cap_status.max_allowed}%`;

            // Compliance alert
            const alertDiv = document.getElementById('complianceAlert');
            if (compliance.overall_compliant) {
                alertDiv.innerHTML = `
                    <div class="compliance-status compliant">
                        <span class="icon">✓</span>
                        <div>
                            <strong>Compliant</strong>
                            <p style="margin: 0; font-size: 14px;">Your surcharge configuration meets all requirements.</p>
                        </div>
                    </div>
                `;
            } else {
                alertDiv.innerHTML = `
                    <div class="compliance-status non-compliant">
                        <span class="icon">⚠</span>
                        <div>
                            <strong>Compliance Issues Detected</strong>
                            <p style="margin: 0; font-size: 14px;">${compliance.recommendations.join(' ')}</p>
                        </div>
                    </div>
                `;
            }

            // Recent transactions
            const tbody = document.getElementById('recentTransactionsTable');
            tbody.innerHTML = '';

            if (stats.recent_transactions.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: #666;">No transactions yet</td></tr>';
            } else {
                stats.recent_transactions.forEach(tx => {
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td>${new Date(tx.transaction_date).toLocaleDateString()}</td>
                        <td>${tx.card_brand}</td>
                        <td>$${tx.base_amount.toFixed(2)}</td>
                        <td>$${tx.surcharge_amount.toFixed(2)}</td>
                        <td>$${tx.total_amount.toFixed(2)}</td>
                        <td><span class="badge ${tx.was_allowed ? 'success' : 'error'}">${tx.was_allowed ? 'Processed' : 'Blocked'}</span></td>
                    `;
                    tbody.appendChild(row);
                });
            }
        }
    } catch (error) {
        console.error('Failed to load dashboard:', error);
    }
}

// Load snippets
async function loadSnippets() {
    const amount = document.getElementById('snippetSampleAmount').value || 100;

    try {
        const response = await fetch(`${API_BASE}/merchant/snippets?sample_amount=${amount}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        const result = await response.json();

        if (result.success) {
            const container = document.getElementById('snippetsContainer');
            container.innerHTML = '';

            for (const [key, snippet] of Object.entries(result.data)) {
                const div = document.createElement('div');
                div.className = 'snippet-card';
                div.innerHTML = `
                    <h4>${snippet.name}</h4>
                    <p>${snippet.description}</p>
                    <div class="snippet-code"><pre>${escapeHtml(snippet.code)}</pre></div>
                    <button class="copy-btn" onclick="copySnippet('${key}')">Copy Code</button>
                    <button class="copy-btn" onclick="previewSnippet('${key}')" style="background: #10b981;">Preview</button>
                    <div id="preview-${key}" class="preview-frame hidden"></div>
                `;
                container.appendChild(div);

                // Store snippet for copying
                div.dataset.code = snippet.code;
            }
        }
    } catch (error) {
        console.error('Failed to load snippets:', error);
    }
}

// Copy snippet
function copySnippet(key) {
    const card = document.querySelector(`[data-code]`);
    const snippetCards = document.querySelectorAll('.snippet-card');

    snippetCards.forEach(card => {
        if (card.querySelector(`#preview-${key}`)) {
            navigator.clipboard.writeText(card.dataset.code);
            alert('Code copied to clipboard!');
        }
    });
}

// Preview snippet
function previewSnippet(key) {
    const previewDiv = document.getElementById(`preview-${key}`);
    const snippetCards = document.querySelectorAll('.snippet-card');

    snippetCards.forEach(card => {
        if (card.querySelector(`#preview-${key}`)) {
            if (previewDiv.classList.contains('hidden')) {
                previewDiv.innerHTML = card.dataset.code;
                previewDiv.classList.remove('hidden');
            } else {
                previewDiv.classList.add('hidden');
            }
        }
    });
}

// Load transactions
async function loadTransactions() {
    try {
        const response = await fetch(`${API_BASE}/merchant/transactions?limit=50`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        const result = await response.json();

        if (result.success) {
            const tbody = document.getElementById('transactionsTable');
            tbody.innerHTML = '';

            if (result.data.length === 0) {
                tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: #666;">No transactions yet</td></tr>';
            } else {
                result.data.forEach(tx => {
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td>${new Date(tx.transaction_date).toLocaleString()}</td>
                        <td>${tx.card_brand}</td>
                        <td>${tx.card_type}</td>
                        <td>$${tx.base_amount.toFixed(2)}</td>
                        <td>$${tx.surcharge_amount.toFixed(2)} (${tx.surcharge_pct}%)</td>
                        <td>$${tx.total_amount.toFixed(2)}</td>
                        <td><span class="badge ${tx.was_allowed ? 'success' : 'error'}">${tx.was_allowed ? 'Processed' : 'Blocked'}</span></td>
                    `;
                    tbody.appendChild(row);
                });
            }
        }

        // Load monthly summary
        const monthlyResponse = await fetch(`${API_BASE}/merchant/reports/monthly?year=${new Date().getFullYear()}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        const monthlyResult = await monthlyResponse.json();

        if (monthlyResult.success) {
            const container = document.getElementById('monthlySummary');
            let html = '<table><thead><tr><th>Month</th><th>Transactions</th><th>Base Amount</th><th>Surcharges</th><th>Total</th></tr></thead><tbody>';

            monthlyResult.data.forEach(month => {
                if (month.total_transactions > 0) {
                    html += `
                        <tr>
                            <td>${month.period}</td>
                            <td>${month.total_transactions}</td>
                            <td>$${month.total_base_amount.toFixed(2)}</td>
                            <td>$${month.total_surcharge_amount.toFixed(2)}</td>
                            <td>$${month.total_amount.toFixed(2)}</td>
                        </tr>
                    `;
                }
            });

            html += '</tbody></table>';
            container.innerHTML = html;
        }
    } catch (error) {
        console.error('Failed to load transactions:', error);
    }
}

// Load compliance
async function loadCompliance() {
    try {
        const response = await fetch(`${API_BASE}/merchant/compliance`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        const result = await response.json();

        if (result.success) {
            const compliance = result.data;
            const container = document.getElementById('complianceDetails');

            let html = `
                <div class="compliance-status ${compliance.overall_compliant ? 'compliant' : 'non-compliant'}">
                    <span class="icon">${compliance.overall_compliant ? '✓' : '⚠'}</span>
                    <div>
                        <strong>${compliance.overall_compliant ? 'Fully Compliant' : 'Compliance Issues Detected'}</strong>
                    </div>
                </div>

                <h3>Jurisdiction Status</h3>
                <p><strong>${compliance.jurisdiction_status.jurisdiction}:</strong>
                    <span class="badge ${compliance.jurisdiction_status.compliant ? 'success' : 'error'}">
                        ${compliance.jurisdiction_status.status}
                    </span>
                </p>
                ${compliance.jurisdiction_status.notes.map(n => `<p style="color: #666; font-size: 14px;">${n}</p>`).join('')}

                <h3>Surcharge Cap Status</h3>
                <p>Current Rate: <strong>${compliance.surcharge_cap_status.current_rate}%</strong></p>
                <p>Maximum Allowed: <strong>${compliance.surcharge_cap_status.max_allowed}%</strong></p>
                <p><span class="badge ${compliance.surcharge_cap_status.compliant ? 'success' : 'error'}">
                    ${compliance.surcharge_cap_status.compliant ? 'Within Cap' : 'Exceeds Cap'}
                </span></p>

                <h3>Disclosure Requirements</h3>
                <ul>
                    ${compliance.disclosure_status.requirements.map(r => `<li>${r}</li>`).join('')}
                </ul>

                <h3>Prohibited Labels</h3>
                <p style="color: #666;">Do not use these terms for surcharge disclosure:</p>
                <ul>
                    ${compliance.disclosure_status.prohibited_labels.map(l => `<li style="color: #ef4444;">"${l}"</li>`).join('')}
                </ul>

                <h3>Network Status</h3>
            `;

            for (const [brand, status] of Object.entries(compliance.network_status)) {
                html += `
                    <div style="margin-bottom: 12px; padding: 12px; background: #f8fafc; border-radius: 8px;">
                        <strong>${brand}</strong>
                        <span class="badge ${status.allowed ? 'success' : 'error'}" style="margin-left: 8px;">
                            ${status.allowed ? 'Allowed' : 'Blocked'}
                        </span>
                        <span class="badge ${status.risk_level === 'LOW' ? 'success' : 'warning'}" style="margin-left: 8px;">
                            ${status.risk_level} Risk
                        </span>
                        ${status.notes.map(n => `<p style="margin: 8px 0 0 0; font-size: 13px; color: #666;">${n}</p>`).join('')}
                    </div>
                `;
            }

            if (compliance.recommendations.length > 0) {
                html += `
                    <h3>Recommendations</h3>
                    <ul>
                        ${compliance.recommendations.map(r => `<li style="color: #f59e0b;">${r}</li>`).join('')}
                    </ul>
                `;
            }

            container.innerHTML = html;

            // Load compliance events
            const eventsResponse = await fetch(`${API_BASE}/merchant/compliance/events`, {
                headers: { 'Authorization': `Bearer ${authToken}` }
            });

            const eventsResult = await eventsResponse.json();

            if (eventsResult.success) {
                const tbody = document.getElementById('complianceEventsTable');
                tbody.innerHTML = '';

                if (eventsResult.data.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: #666;">No compliance events</td></tr>';
                } else {
                    eventsResult.data.forEach(event => {
                        const row = document.createElement('tr');
                        row.innerHTML = `
                            <td>${new Date(event.event_date).toLocaleDateString()}</td>
                            <td>${event.event_type}</td>
                            <td>${event.details}</td>
                            <td><span class="badge ${event.resolved ? 'success' : 'warning'}">${event.resolved ? 'Resolved' : 'Open'}</span></td>
                            <td>${!event.resolved ? `<button class="copy-btn" onclick="resolveEvent('${event.id}')">Resolve</button>` : '-'}</td>
                        `;
                        tbody.appendChild(row);
                    });
                }
            }
        }
    } catch (error) {
        console.error('Failed to load compliance:', error);
    }
}

// Resolve compliance event
async function resolveEvent(eventId) {
    try {
        const response = await fetch(`${API_BASE}/merchant/compliance/events/${eventId}/resolve`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (response.ok) {
            loadCompliance();
        }
    } catch (error) {
        console.error('Failed to resolve event:', error);
    }
}

// API Key functions
function toggleApiKey() {
    const display = document.getElementById('apiKeyDisplay');
    if (apiKeyVisible) {
        display.textContent = '••••••••••••••••';
        apiKeyVisible = false;
    } else {
        display.textContent = currentMerchant.api_key;
        apiKeyVisible = true;
    }
}

function copyApiKey() {
    navigator.clipboard.writeText(currentMerchant.api_key);
    alert('API key copied to clipboard!');
}

async function regenerateApiKey() {
    if (!confirm('Are you sure you want to regenerate your API key? This will invalidate the current key.')) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/merchant/regenerate-api-key`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        const result = await response.json();

        if (result.success) {
            currentMerchant.api_key = result.data.api_key;
            document.getElementById('apiKeyDisplay').textContent = result.data.api_key;
            apiKeyVisible = true;
            alert('API key regenerated successfully!');
        }
    } catch (error) {
        alert('Failed to regenerate API key');
    }
}

// Utility functions
function showError(elementId, message) {
    const el = document.getElementById(elementId);
    el.textContent = message;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 5000);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
