// Card and network types
export type CardBrand = 'VISA' | 'MASTERCARD' | 'AMEX' | 'DISCOVER';
export type CardType = 'CREDIT' | 'DEBIT' | 'PREPAID';
export type Region = 'US' | 'CA';
export type RiskLevel = 'LOW' | 'HIGH';
export type JurisdictionStatus = 'ALLOWED' | 'PROHIBITED';

// Cap configuration
export interface CapConfig {
  basis: 'lesser_of_mdr_or_network_cap' | 'parity_with_all_accepted_brands' | 'actual_cost_only';
  network_cap_pct: number | null;
  mdr_cap: boolean;
  parity_required?: boolean;
  level_playing_field?: boolean;
}

// Notice requirements
export interface NoticeRequirements {
  to_network: boolean | 'depends';
  to_acquirer: boolean;
  lead_time_days: number | null;
}

// Disclosure requirements
export interface DisclosureRequirements {
  entry: boolean | 'conditional';
  pos: boolean | 'conditional';
  ecom_first_page: boolean | 'conditional';
  receipt: boolean | 'conditional';
}

// Signage configuration
export interface SignageConfig {
  min_font_pt?: number;
  font_family?: string;
  label: string;
  must_not_be_smaller_than_surrounding?: boolean;
  placement?: string;
}

// Receipt configuration
export interface ReceiptConfig {
  separate_line_item: boolean;
  label: string;
  show_dollar_amount: boolean;
  show_percentage?: boolean;
}

// E-commerce checkout configuration
export interface EcomCheckoutConfig {
  min_font_pt?: number;
  font_family?: string;
  label: string;
  cancel_option_required: boolean;
  placement?: string;
}

// Presentation requirements
export interface PresentationRequirements {
  entry_signage?: SignageConfig;
  pos_signage?: SignageConfig;
  ecom_checkout?: EcomCheckoutConfig;
  receipt?: ReceiptConfig;
  prohibited_labels?: string[];
  parity_note?: string;
  level_playing_field_note?: string;
  brand_or_product_level?: string;
}

// Network policy
export interface NetworkPolicy {
  brand: CardBrand;
  region: Region;
  allowed_card_types: CardType[];
  prohibited_card_types: CardType[];
  cap: CapConfig;
  notices: NoticeRequirements;
  disclosures: DisclosureRequirements;
  risk_level: RiskLevel;
  default_behavior?: 'BLOCK_UNLESS_OVERRIDE';
  presentation: PresentationRequirements;
}

// Jurisdiction presentation
export interface JurisdictionPresentation {
  note?: string;
  cap_basis?: string;
  price_display?: 'total_inclusive';
  advertised_price_includes_surcharge?: boolean;
  separate_subtotal_prohibited_at_checkout?: boolean;
}

// Jurisdiction policy
export interface JurisdictionPolicy {
  country: Region;
  jurisdiction: string;
  status: JurisdictionStatus;
  cap_pct?: number;
  enhanced_disclosure?: boolean;
  presentation?: JurisdictionPresentation;
}

// Full policy document
export interface SurchargePolicy {
  policy_version: string;
  networks: NetworkPolicy[];
  jurisdictions: JurisdictionPolicy[];
}

// Merchant configuration
export interface MerchantConfig {
  merchant_id: string;
  name: string;
  country: Region;
  jurisdiction: string;
  mdr_pct: number; // Merchant discount rate
  accepted_brands: CardBrand[];
  surcharge_enabled: boolean;
  surcharge_pct?: number;
  amex_override?: boolean;
  discover_override?: boolean;
}

// Surcharge calculation request
export interface SurchargeRequest {
  merchant: MerchantConfig;
  transaction: {
    amount: number;
    card_brand: CardBrand;
    card_type: CardType;
    is_ecommerce: boolean;
  };
}

// Validation result
export interface ValidationResult {
  allowed: boolean;
  reason?: string;
  warnings: string[];
  notes: string[];
}

// Surcharge calculation result
export interface SurchargeResult {
  allowed: boolean;
  surcharge_applicable: boolean;
  base_amount: number;
  surcharge_amount: number;
  surcharge_pct: number;
  total_amount: number;
  effective_cap_pct: number;
  validation: ValidationResult;
  disclosures: DisclosureResult;
}

// Disclosure result
export interface DisclosureResult {
  entry_required: boolean;
  pos_required: boolean;
  ecom_required: boolean;
  receipt_required: boolean;
  receipt_text: string;
  signage_requirements: SignageConfig | null;
  prohibited_labels: string[];
  special_notes: string[];
}

// Compliance check result
export interface ComplianceCheckResult {
  compliant: boolean;
  jurisdiction_allowed: boolean;
  network_allowed: boolean;
  card_type_allowed: boolean;
  surcharge_within_cap: boolean;
  issues: string[];
  recommendations: string[];
}

// API response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
}
