// Surcharge Compliance App - Frontend JavaScript

const API_BASE = '/api';

// US States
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

// Canadian Provinces
const CA_PROVINCES = [
    'Alberta', 'British Columbia', 'Manitoba', 'New Brunswick', 'Newfoundland and Labrador',
    'Northwest Territories', 'Nova Scotia', 'Nunavut', 'Ontario', 'Prince Edward Island',
    'Quebec', 'Saskatchewan', 'Yukon'
];

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initForms();
    loadPolicyVersion();
    populateJurisdictions('country', 'jurisdiction');
    populateJurisdictions('compCountry', 'compJurisdiction');
});

// Tab navigation
function initTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.dataset.tab;

            // Update buttons
            tabButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // Update content
            document.querySelectorAll('.tab-content').forEach(content => {
                content.classList.remove('active');
            });
            document.getElementById(tabId).classList.add('active');
        });
    });
}

// Initialize forms
function initForms() {
    // Calculator form
    document.getElementById('calculatorForm').addEventListener('submit', handleCalculate);
    document.getElementById('country').addEventListener('change', () => {
        populateJurisdictions('country', 'jurisdiction');
    });

    // Compliance form
    document.getElementById('complianceForm').addEventListener('submit', handleCompliance);
    document.getElementById('compCountry').addEventListener('change', () => {
        populateJurisdictions('compCountry', 'compJurisdiction');
    });

    // Jurisdictions
    document.getElementById('loadJurisdictions').addEventListener('click', loadJurisdictions);

    // Networks
    document.getElementById('loadNetworks').addEventListener('click', loadNetworks);
}

// Populate jurisdiction dropdown
function populateJurisdictions(countryId, jurisdictionId) {
    const country = document.getElementById(countryId).value;
    const select = document.getElementById(jurisdictionId);
    select.innerHTML = '<option value="">Select...</option>';

    const jurisdictions = country === 'CA' ? CA_PROVINCES : US_STATES;
    jurisdictions.forEach(j => {
        const option = document.createElement('option');
        option.value = j;
        option.textContent = j;
        select.appendChild(option);
    });

    // Default selection
    if (jurisdictions.length > 0) {
        select.value = country === 'CA' ? 'Ontario' : 'Texas';
    }
}

// Load policy version
async function loadPolicyVersion() {
    try {
        const response = await fetch('/health');
        const data = await response.json();
        document.getElementById('policyVersion').textContent = data.policy_version;
    } catch (error) {
        document.getElementById('policyVersion').textContent = 'Error loading';
    }
}

// Handle surcharge calculation
async function handleCalculate(e) {
    e.preventDefault();

    const request = {
        merchant: {
            merchant_id: document.getElementById('merchantId').value,
            name: document.getElementById('merchantName').value,
            country: document.getElementById('country').value,
            jurisdiction: document.getElementById('jurisdiction').value,
            mdr_pct: parseFloat(document.getElementById('mdrPct').value),
            accepted_brands: ['VISA', 'MASTERCARD', 'AMEX', 'DISCOVER'],
            surcharge_enabled: document.getElementById('surchargeEnabled').checked,
            surcharge_pct: parseFloat(document.getElementById('surchargePct').value) || undefined,
            amex_override: document.getElementById('amexOverride').checked,
            discover_override: document.getElementById('discoverOverride').checked
        },
        transaction: {
            amount: parseFloat(document.getElementById('amount').value),
            card_brand: document.getElementById('cardBrand').value,
            card_type: document.getElementById('cardType').value,
            is_ecommerce: document.getElementById('isEcommerce').value === 'true'
        }
    };

    try {
        const response = await fetch(`${API_BASE}/surcharge/calculate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(request)
        });

        const result = await response.json();
        displayCalculationResult(result);
    } catch (error) {
        displayError('calculatorResult', error.message);
    }
}

// Display calculation result
function displayCalculationResult(result) {
    const container = document.getElementById('calculatorResult');
    const content = document.getElementById('resultContent');

    if (!result.success) {
        displayError('calculatorResult', result.error);
        return;
    }

    const data = result.data;
    container.classList.remove('hidden', 'success', 'warning', 'error');

    if (data.allowed && data.surcharge_applicable) {
        container.classList.add('success');
    } else if (!data.allowed) {
        container.classList.add('error');
    } else {
        container.classList.add('warning');
    }

    let html = `
        <div class="result-summary">
            <div class="result-item">
                <div class="label">Status</div>
                <div class="value ${data.allowed ? 'allowed' : 'blocked'}">
                    ${data.allowed ? 'Allowed' : 'Blocked'}
                </div>
            </div>
            <div class="result-item">
                <div class="label">Base Amount</div>
                <div class="value">$${data.base_amount.toFixed(2)}</div>
            </div>
            <div class="result-item">
                <div class="label">Surcharge</div>
                <div class="value">$${data.surcharge_amount.toFixed(2)}</div>
            </div>
            <div class="result-item">
                <div class="label">Total</div>
                <div class="value">$${data.total_amount.toFixed(2)}</div>
            </div>
            <div class="result-item">
                <div class="label">Surcharge Rate</div>
                <div class="value">${data.surcharge_pct.toFixed(2)}%</div>
            </div>
            <div class="result-item">
                <div class="label">Effective Cap</div>
                <div class="value">${data.effective_cap_pct.toFixed(2)}%</div>
            </div>
        </div>
    `;

    // Validation messages
    if (data.validation.reason) {
        html += `<div class="note-list"><li><strong>Reason:</strong> ${data.validation.reason}</li></div>`;
    }

    if (data.validation.warnings.length > 0) {
        html += `<h3>Warnings</h3><ul class="warning-list">`;
        data.validation.warnings.forEach(w => {
            html += `<li>${w}</li>`;
        });
        html += `</ul>`;
    }

    if (data.validation.notes.length > 0) {
        html += `<h3>Notes</h3><ul class="note-list">`;
        data.validation.notes.forEach(n => {
            html += `<li>${n}</li>`;
        });
        html += `</ul>`;
    }

    // Disclosures section
    if (data.disclosures) {
        html += `
            <div class="disclosure-section">
                <h3>Disclosure Requirements</h3>
                <div class="disclosure-grid">
                    <div class="disclosure-item ${data.disclosures.entry_required ? 'required' : ''}">
                        ${data.disclosures.entry_required ? '&#10003;' : '&#10007;'} Entry Signage
                    </div>
                    <div class="disclosure-item ${data.disclosures.pos_required ? 'required' : ''}">
                        ${data.disclosures.pos_required ? '&#10003;' : '&#10007;'} POS Signage
                    </div>
                    <div class="disclosure-item ${data.disclosures.ecom_required ? 'required' : ''}">
                        ${data.disclosures.ecom_required ? '&#10003;' : '&#10007;'} E-commerce
                    </div>
                    <div class="disclosure-item ${data.disclosures.receipt_required ? 'required' : ''}">
                        ${data.disclosures.receipt_required ? '&#10003;' : '&#10007;'} Receipt
                    </div>
                </div>
        `;

        if (data.disclosures.receipt_text) {
            html += `
                <h4>Receipt Preview</h4>
                <div class="receipt-preview">${data.disclosures.receipt_text}</div>
            `;
        }

        if (data.disclosures.prohibited_labels && data.disclosures.prohibited_labels.length > 0) {
            html += `<h4>Prohibited Labels</h4><ul class="warning-list">`;
            data.disclosures.prohibited_labels.forEach(label => {
                html += `<li>"${label}"</li>`;
            });
            html += `</ul>`;
        }

        if (data.disclosures.special_notes && data.disclosures.special_notes.length > 0) {
            html += `<h4>Special Notes</h4><ul class="note-list">`;
            data.disclosures.special_notes.forEach(note => {
                html += `<li>${note}</li>`;
            });
            html += `</ul>`;
        }

        html += `</div>`;
    }

    content.innerHTML = html;
    container.classList.remove('hidden');
}

// Handle compliance check
async function handleCompliance(e) {
    e.preventDefault();

    const brands = [];
    document.querySelectorAll('input[name="compBrands"]:checked').forEach(cb => {
        brands.push(cb.value);
    });

    const request = {
        merchant_id: document.getElementById('compMerchantId').value,
        name: document.getElementById('compMerchantName').value,
        country: document.getElementById('compCountry').value,
        jurisdiction: document.getElementById('compJurisdiction').value,
        mdr_pct: parseFloat(document.getElementById('compMdrPct').value),
        accepted_brands: brands,
        surcharge_enabled: document.getElementById('compSurchargeEnabled').checked,
        surcharge_pct: parseFloat(document.getElementById('compSurchargePct').value) || undefined,
        amex_override: document.getElementById('compAmexOverride').checked,
        discover_override: document.getElementById('compDiscoverOverride').checked
    };

    try {
        const response = await fetch(`${API_BASE}/surcharge/compliance`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(request)
        });

        const result = await response.json();
        displayComplianceResult(result);
    } catch (error) {
        displayError('complianceResult', error.message);
    }
}

// Display compliance result
function displayComplianceResult(result) {
    const container = document.getElementById('complianceResult');
    const content = document.getElementById('compResultContent');

    if (!result.success) {
        displayError('complianceResult', result.error);
        return;
    }

    const data = result.data;
    container.classList.remove('hidden', 'success', 'warning', 'error');
    container.classList.add(data.compliant ? 'success' : 'error');

    let html = `
        <div class="result-summary">
            <div class="result-item">
                <div class="label">Overall Status</div>
                <div class="value">
                    <span class="status-badge ${data.compliant ? 'compliant' : 'non-compliant'}">
                        ${data.compliant ? 'Compliant' : 'Non-Compliant'}
                    </span>
                </div>
            </div>
            <div class="result-item">
                <div class="label">Jurisdiction</div>
                <div class="value ${data.jurisdiction_allowed ? 'allowed' : 'blocked'}">
                    ${data.jurisdiction_allowed ? 'Allowed' : 'Prohibited'}
                </div>
            </div>
            <div class="result-item">
                <div class="label">Networks</div>
                <div class="value ${data.network_allowed ? 'allowed' : 'blocked'}">
                    ${data.network_allowed ? 'Allowed' : 'Issues Found'}
                </div>
            </div>
            <div class="result-item">
                <div class="label">Surcharge Cap</div>
                <div class="value ${data.surcharge_within_cap ? 'allowed' : 'blocked'}">
                    ${data.surcharge_within_cap ? 'Within Cap' : 'Exceeds Cap'}
                </div>
            </div>
        </div>
    `;

    if (data.issues.length > 0) {
        html += `<h3>Issues</h3><ul class="warning-list">`;
        data.issues.forEach(issue => {
            html += `<li>${issue}</li>`;
        });
        html += `</ul>`;
    }

    if (data.recommendations.length > 0) {
        html += `<h3>Recommendations</h3><ul class="note-list">`;
        data.recommendations.forEach(rec => {
            html += `<li>${rec}</li>`;
        });
        html += `</ul>`;
    }

    content.innerHTML = html;
    container.classList.remove('hidden');
}

// Load jurisdictions
async function loadJurisdictions() {
    const country = document.getElementById('jurCountry').value;
    const filter = document.getElementById('jurFilter').value;

    let url = `${API_BASE}/jurisdictions`;
    if (filter === 'allowed' && country) {
        url = `${API_BASE}/jurisdictions/allowed?country=${country}`;
    } else if (filter === 'prohibited') {
        url = `${API_BASE}/jurisdictions/prohibited${country ? `?country=${country}` : ''}`;
    } else if (country) {
        url = `${API_BASE}/jurisdictions?country=${country}`;
    }

    try {
        const response = await fetch(url);
        const result = await response.json();
        displayJurisdictions(result);
    } catch (error) {
        displayError('jurisdictionsList', error.message);
    }
}

// Display jurisdictions
function displayJurisdictions(result) {
    const container = document.getElementById('jurisdictionsList');
    const content = document.getElementById('jurContent');

    if (!result.success) {
        displayError('jurisdictionsList', result.error);
        return;
    }

    const jurisdictions = result.data;
    let html = `<p>Found ${jurisdictions.length} jurisdiction(s)</p>`;

    jurisdictions.forEach(j => {
        html += `
            <div class="jurisdiction-card">
                <div class="jurisdiction-info">
                    <h4>${j.jurisdiction}</h4>
                    <p>${j.country === 'US' ? 'United States' : 'Canada'}</p>
                    ${j.cap_pct ? `<p>State Cap: ${j.cap_pct}%</p>` : ''}
                    ${j.enhanced_disclosure ? '<p><em>Enhanced disclosure required</em></p>' : ''}
                    ${j.presentation?.note ? `<div class="jurisdiction-note">${j.presentation.note}</div>` : ''}
                </div>
                <span class="status-badge ${j.status.toLowerCase()}">${j.status}</span>
            </div>
        `;
    });

    content.innerHTML = html;
    container.classList.remove('hidden');
}

// Load networks
async function loadNetworks() {
    const region = document.getElementById('netRegion').value;
    const brand = document.getElementById('netBrand').value;

    let url = `${API_BASE}/networks`;
    const params = [];
    if (region) params.push(`region=${region}`);
    if (brand) params.push(`brand=${brand}`);
    if (params.length > 0) url += '?' + params.join('&');

    // If specific brand and region, use details endpoint
    if (brand && region) {
        url = `${API_BASE}/networks/details?brand=${brand}&region=${region}`;
    }

    try {
        const response = await fetch(url);
        const result = await response.json();
        displayNetworks(result, brand && region);
    } catch (error) {
        displayError('networksList', error.message);
    }
}

// Display networks
function displayNetworks(result, isSingle) {
    const container = document.getElementById('networksList');
    const content = document.getElementById('netContent');

    if (!result.success) {
        displayError('networksList', result.error);
        return;
    }

    const networks = isSingle ? [result.data] : result.data;
    let html = `<p>Found ${networks.length} network policy(ies)</p>`;

    networks.forEach(n => {
        html += `
            <div class="network-card">
                <h4>
                    ${n.brand} - ${n.region}
                    <span class="status-badge ${n.risk_level.toLowerCase()}">${n.risk_level} Risk</span>
                </h4>
                <div class="network-details">
                    <div class="detail-item">
                        <div class="label">Network Cap</div>
                        <div class="value">${n.cap.network_cap_pct !== null ? n.cap.network_cap_pct + '%' : 'N/A'}</div>
                    </div>
                    <div class="detail-item">
                        <div class="label">Cap Basis</div>
                        <div class="value">${formatCapBasis(n.cap.basis)}</div>
                    </div>
                    <div class="detail-item">
                        <div class="label">MDR Cap Applies</div>
                        <div class="value">${n.cap.mdr_cap ? 'Yes' : 'No'}</div>
                    </div>
                    <div class="detail-item">
                        <div class="label">Allowed Card Types</div>
                        <div class="value">${n.allowed_card_types.join(', ')}</div>
                    </div>
                    <div class="detail-item">
                        <div class="label">Prohibited Card Types</div>
                        <div class="value">${n.prohibited_card_types.join(', ')}</div>
                    </div>
                    <div class="detail-item">
                        <div class="label">Lead Time</div>
                        <div class="value">${n.notices.lead_time_days ? n.notices.lead_time_days + ' days' : 'Varies'}</div>
                    </div>
                </div>
                ${n.default_behavior ? `<p class="text-warning"><strong>Note:</strong> ${n.default_behavior.replace(/_/g, ' ')}</p>` : ''}
                ${n.presentation?.parity_note ? `<div class="jurisdiction-note">${n.presentation.parity_note}</div>` : ''}
                ${n.presentation?.level_playing_field_note ? `<div class="jurisdiction-note">${n.presentation.level_playing_field_note}</div>` : ''}
            </div>
        `;
    });

    content.innerHTML = html;
    container.classList.remove('hidden');
}

// Format cap basis for display
function formatCapBasis(basis) {
    const formats = {
        'lesser_of_mdr_or_network_cap': 'Lesser of MDR or Network Cap',
        'parity_with_all_accepted_brands': 'Parity Required',
        'actual_cost_only': 'Actual Cost Only'
    };
    return formats[basis] || basis;
}

// Display error
function displayError(containerId, message) {
    const container = document.getElementById(containerId);
    container.classList.remove('hidden', 'success', 'warning');
    container.classList.add('error');

    const contentId = containerId === 'calculatorResult' ? 'resultContent' :
                      containerId === 'complianceResult' ? 'compResultContent' :
                      containerId === 'jurisdictionsList' ? 'jurContent' : 'netContent';

    document.getElementById(contentId).innerHTML = `
        <div class="warning-list">
            <li><strong>Error:</strong> ${message}</li>
        </div>
    `;
}
