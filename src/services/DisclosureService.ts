import {
  DisclosureResult,
  CardBrand,
  Region,
  SignageConfig,
} from '../types';
import { policyService } from './PolicyService';
import { jurisdictionService } from './JurisdictionService';

class DisclosureService {
  generateDisclosures(
    brand: CardBrand,
    country: Region,
    jurisdiction: string,
    surchargePct: number,
    surchargeAmount: number,
    isEcommerce: boolean
  ): DisclosureResult {
    const networkPolicy = policyService.getNetworkPolicy(brand, country);
    const jurisdictionPolicy = policyService.getJurisdiction(country, jurisdiction);

    if (!networkPolicy) {
      return this.getEmptyDisclosures();
    }

    const disclosures = networkPolicy.disclosures;
    const presentation = networkPolicy.presentation;

    // Determine disclosure requirements
    const entryRequired = this.isDisclosureRequired(disclosures.entry);
    const posRequired = this.isDisclosureRequired(disclosures.pos);
    const ecomRequired = this.isDisclosureRequired(disclosures.ecom_first_page);
    const receiptRequired = this.isDisclosureRequired(disclosures.receipt);

    // Get signage requirements
    let signageRequirements: SignageConfig | null = null;
    if (isEcommerce && presentation.ecom_checkout) {
      signageRequirements = {
        min_font_pt: presentation.ecom_checkout.min_font_pt,
        font_family: presentation.ecom_checkout.font_family,
        label: presentation.ecom_checkout.label,
        placement: presentation.ecom_checkout.placement,
      };
    } else if (presentation.pos_signage) {
      signageRequirements = presentation.pos_signage;
    }

    // Generate receipt text
    const receiptText = this.generateReceiptText(
      presentation.receipt?.label || 'surcharge',
      surchargeAmount,
      surchargePct,
      presentation.receipt?.show_dollar_amount ?? true,
      presentation.receipt?.show_percentage ?? false
    );

    // Collect special notes
    const specialNotes: string[] = [];

    if (presentation.parity_note) {
      specialNotes.push(presentation.parity_note);
    }

    if (presentation.level_playing_field_note) {
      specialNotes.push(presentation.level_playing_field_note);
    }

    if (jurisdictionPolicy?.presentation?.note) {
      specialNotes.push(jurisdictionPolicy.presentation.note);
    }

    // Enhanced disclosure notes
    if (jurisdictionPolicy?.enhanced_disclosure) {
      specialNotes.push(`Enhanced disclosure required in ${jurisdiction}`);
    }

    if (jurisdictionPolicy?.presentation?.price_display === 'total_inclusive') {
      specialNotes.push('Total-inclusive pricing required');
    }

    return {
      entry_required: entryRequired,
      pos_required: posRequired,
      ecom_required: ecomRequired,
      receipt_required: receiptRequired,
      receipt_text: receiptText,
      signage_requirements: signageRequirements,
      prohibited_labels: presentation.prohibited_labels || [],
      special_notes: specialNotes,
    };
  }

  generateSignageText(
    brand: CardBrand,
    country: Region,
    surchargePct: number,
    signageType: 'entry' | 'pos' | 'ecom'
  ): string {
    const networkPolicy = policyService.getNetworkPolicy(brand, country);
    if (!networkPolicy) {
      return '';
    }

    const label = networkPolicy.presentation.entry_signage?.label || 'surcharge';
    const capitalizedLabel = label.charAt(0).toUpperCase() + label.slice(1);

    switch (signageType) {
      case 'entry':
        return `A ${surchargePct}% ${label} applies to credit card transactions.`;
      case 'pos':
        return `${capitalizedLabel}: ${surchargePct}% will be added to credit card purchases.`;
      case 'ecom':
        return `A ${surchargePct}% ${label} will be applied to credit card payments. You may cancel this transaction.`;
      default:
        return '';
    }
  }

  generateReceiptText(
    label: string,
    amount: number,
    percentage: number,
    showAmount: boolean,
    showPercentage: boolean
  ): string {
    const capitalizedLabel = label.charAt(0).toUpperCase() + label.slice(1);

    if (showAmount && showPercentage) {
      return `${capitalizedLabel}: $${amount.toFixed(2)} (${percentage}%)`;
    } else if (showAmount) {
      return `${capitalizedLabel}: $${amount.toFixed(2)}`;
    } else if (showPercentage) {
      return `${capitalizedLabel}: ${percentage}%`;
    }

    return `${capitalizedLabel}: $${amount.toFixed(2)}`;
  }

  validateLabel(label: string, brand: CardBrand, country: Region): { valid: boolean; reason?: string } {
    const networkPolicy = policyService.getNetworkPolicy(brand, country);
    if (!networkPolicy) {
      return { valid: true };
    }

    const prohibitedLabels = networkPolicy.presentation.prohibited_labels || [];
    const normalizedLabel = label.toLowerCase().trim();

    for (const prohibited of prohibitedLabels) {
      if (normalizedLabel.includes(prohibited.toLowerCase())) {
        return {
          valid: false,
          reason: `Label contains prohibited term: "${prohibited}"`,
        };
      }
    }

    return { valid: true };
  }

  getRequiredDisclosureLocations(
    brand: CardBrand,
    country: Region,
    jurisdiction: string
  ): string[] {
    const locations: string[] = [];
    const networkPolicy = policyService.getNetworkPolicy(brand, country);
    const jurisdictionPolicy = policyService.getJurisdiction(country, jurisdiction);

    if (!networkPolicy) {
      return locations;
    }

    const disclosures = networkPolicy.disclosures;

    if (this.isDisclosureRequired(disclosures.entry)) {
      locations.push('store_entrance');
      if (jurisdictionPolicy?.enhanced_disclosure) {
        locations.push('all_entrances');
      }
    }

    if (this.isDisclosureRequired(disclosures.pos)) {
      locations.push('point_of_sale');
      if (jurisdictionPolicy?.enhanced_disclosure) {
        locations.push('all_pos_terminals');
      }
    }

    if (this.isDisclosureRequired(disclosures.ecom_first_page)) {
      locations.push('website_homepage');
      locations.push('checkout_page');
    }

    if (this.isDisclosureRequired(disclosures.receipt)) {
      locations.push('receipt');
    }

    return locations;
  }

  private isDisclosureRequired(value: boolean | 'conditional'): boolean {
    return value === true || value === 'conditional';
  }

  private getEmptyDisclosures(): DisclosureResult {
    return {
      entry_required: false,
      pos_required: false,
      ecom_required: false,
      receipt_required: false,
      receipt_text: '',
      signage_requirements: null,
      prohibited_labels: [],
      special_notes: [],
    };
  }
}

export const disclosureService = new DisclosureService();
export default DisclosureService;
