# Surcharge Compliance App

A comprehensive credit card surcharge compliance application that calculates surcharges, validates compliance with network rules and jurisdiction laws, and generates required disclosures.

## Features

- **Surcharge Calculator**: Calculate compliant surcharges based on card brand, card type, jurisdiction, and merchant configuration
- **Compliance Checker**: Validate merchant surcharge programs against network and jurisdiction rules
- **Jurisdiction Rules**: Check surcharge legality across all US states and Canadian provinces
- **Network Policies**: View detailed policies for Visa, Mastercard, American Express, and Discover
- **Disclosure Generator**: Generate compliant signage, receipt text, and disclosure requirements

## Policy Coverage

### Supported Card Networks
- **Visa** (US & Canada)
- **Mastercard** (US & Canada)
- **American Express** (US & Canada) - High risk, requires manual override
- **Discover** (US & Canada) - High risk, requires manual override

### Jurisdiction Coverage
- All 50 US States + DC
- All 13 Canadian Provinces and Territories

### Key Rules Implemented
- Network-specific surcharge caps (Visa 3%, Mastercard 4%, Canada 2.4%)
- MDR (Merchant Discount Rate) cap enforcement
- State-specific caps (e.g., Colorado 2%)
- Prohibited jurisdictions (California, Connecticut, Massachusetts, Maine)
- Enhanced disclosure requirements (New York, Michigan, Minnesota)
- Total-inclusive pricing requirements (New York, Minnesota)
- Card type restrictions (credit only - no debit/prepaid)
- Prohibited label validation

## Installation

```bash
# Install dependencies
npm install

# Build the TypeScript code
npm run build

# Start the server
npm start

# Or run in development mode
npm run dev
```

## Usage

### Start the Server

```bash
npm start
```

The server will start on `http://localhost:3000`

### Access the Web UI

Open `http://localhost:3000` in your browser to access the interactive web interface.

### API Endpoints

#### Surcharge Operations

**Calculate Surcharge**
```bash
POST /api/surcharge/calculate
Content-Type: application/json

{
  "merchant": {
    "merchant_id": "MERCH001",
    "name": "Sample Store",
    "country": "US",
    "jurisdiction": "Texas",
    "mdr_pct": 2.5,
    "accepted_brands": ["VISA", "MASTERCARD"],
    "surcharge_enabled": true,
    "surcharge_pct": 2.5
  },
  "transaction": {
    "amount": 100,
    "card_brand": "VISA",
    "card_type": "CREDIT",
    "is_ecommerce": false
  }
}
```

**Check Compliance**
```bash
POST /api/surcharge/compliance
Content-Type: application/json

{
  "merchant_id": "MERCH001",
  "name": "Sample Store",
  "country": "US",
  "jurisdiction": "Texas",
  "mdr_pct": 2.5,
  "accepted_brands": ["VISA", "MASTERCARD"],
  "surcharge_enabled": true,
  "surcharge_pct": 2.5
}
```

**Get Maximum Allowed Surcharge**
```bash
GET /api/surcharge/max-surcharge?country=US&jurisdiction=Texas&mdr_pct=2.5&brand=VISA
```

#### Jurisdiction Operations

```bash
# Get all jurisdictions
GET /api/jurisdictions

# Get jurisdictions by country
GET /api/jurisdictions?country=US

# Get prohibited jurisdictions
GET /api/jurisdictions/prohibited

# Get allowed jurisdictions
GET /api/jurisdictions/allowed?country=US

# Validate a jurisdiction
GET /api/jurisdictions/validate?country=US&jurisdiction=Texas

# Get jurisdiction details
GET /api/jurisdictions/details?country=US&jurisdiction=Texas
```

#### Network Operations

```bash
# Get all network policies
GET /api/networks

# Get policies by region
GET /api/networks?region=US

# Get network details
GET /api/networks/details?brand=VISA&region=US

# Validate card type
GET /api/networks/validate-card?brand=VISA&card_type=CREDIT&region=US

# Get network cap
GET /api/networks/cap?brand=VISA&region=US&mdr_pct=2.5

# Get high-risk networks
GET /api/networks/high-risk?region=US

# Get prohibited labels
GET /api/networks/prohibited-labels?brand=VISA&region=US
```

#### Disclosure Operations

```bash
# Generate disclosures
GET /api/disclosures/generate?brand=VISA&country=US&jurisdiction=Texas&surcharge_pct=2.5&surcharge_amount=2.50

# Get signage text
GET /api/disclosures/signage?brand=VISA&country=US&surcharge_pct=2.5&signage_type=entry

# Validate a label
GET /api/disclosures/validate-label?label=surcharge&brand=VISA&country=US

# Get required disclosure locations
GET /api/disclosures/locations?brand=VISA&country=US&jurisdiction=Texas

# Generate receipt text
GET /api/disclosures/receipt-text?label=Surcharge&amount=2.50&percentage=2.5&show_amount=true
```

## Testing

```bash
# Run tests
npm test

# Run tests with coverage
npm test -- --coverage
```

## Project Structure

```
surcharge-app/
├── src/
│   ├── data/
│   │   └── policy.json          # Surcharge policy rules
│   ├── routes/
│   │   ├── index.ts             # Route aggregator
│   │   ├── surcharge.ts         # Surcharge calculation routes
│   │   ├── jurisdiction.ts      # Jurisdiction routes
│   │   ├── network.ts           # Network policy routes
│   │   └── disclosure.ts        # Disclosure routes
│   ├── services/
│   │   ├── PolicyService.ts     # Policy data access
│   │   ├── JurisdictionService.ts  # Jurisdiction validation
│   │   ├── NetworkService.ts    # Network rules
│   │   ├── SurchargeEngine.ts   # Core calculation engine
│   │   ├── DisclosureService.ts # Disclosure generation
│   │   └── *.test.ts            # Service tests
│   ├── types/
│   │   └── index.ts             # TypeScript interfaces
│   └── server.ts                # Express server
├── public/
│   ├── index.html               # Frontend UI
│   ├── styles.css               # CSS styles
│   └── app.js                   # Frontend JavaScript
├── package.json
├── tsconfig.json
├── jest.config.js
└── README.md
```

## Key Compliance Rules

### Prohibited Jurisdictions (US)
- California (SB 478)
- Connecticut
- Massachusetts
- Maine

### State-Specific Caps
- Colorado: 2% maximum
- Nevada, New Jersey, South Dakota: Actual cost only

### Enhanced Disclosure States
- **New York**: Total-inclusive pricing required, $500 fine per offense
- **Michigan**: Signage at every entrance and every POS
- **Minnesota**: Surcharge must be incorporated into advertised price

### Network Risk Levels
- **Low Risk**: Visa, Mastercard
- **High Risk**: American Express (parity required), Discover (level playing field)

### Prohibited Labels
- "non-cash adjustment"
- "non-cash fee"
- "processing fee"
- "card fee"

## Policy Version

Current policy version: **2026-01-31**

## License

MIT
