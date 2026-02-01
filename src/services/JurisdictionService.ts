import {
  JurisdictionPolicy,
  Region,
  ValidationResult,
  MerchantConfig,
} from '../types';
import { policyService } from './PolicyService';

class JurisdictionService {
  validateJurisdiction(
    country: Region,
    jurisdiction: string
  ): ValidationResult {
    const warnings: string[] = [];
    const notes: string[] = [];

    const jurisdictionPolicy = policyService.getJurisdiction(country, jurisdiction);

    if (!jurisdictionPolicy) {
      return {
        allowed: false,
        reason: `Unknown jurisdiction: ${jurisdiction}, ${country}`,
        warnings,
        notes,
      };
    }

    if (jurisdictionPolicy.status === 'PROHIBITED') {
      const note = jurisdictionPolicy.presentation?.note ||
        'Surcharging is prohibited in this jurisdiction.';
      return {
        allowed: false,
        reason: `Surcharging prohibited in ${jurisdiction}`,
        warnings,
        notes: [note],
      };
    }

    // Add jurisdiction-specific notes and warnings
    if (jurisdictionPolicy.presentation?.note) {
      notes.push(jurisdictionPolicy.presentation.note);
    }

    if (jurisdictionPolicy.enhanced_disclosure) {
      warnings.push(`Enhanced disclosure requirements apply in ${jurisdiction}`);
    }

    if (jurisdictionPolicy.presentation?.price_display === 'total_inclusive') {
      warnings.push('Total-inclusive pricing required - surcharge must be incorporated into advertised price');
    }

    if (jurisdictionPolicy.presentation?.separate_subtotal_prohibited_at_checkout) {
      warnings.push('Separate subtotal line prohibited at checkout');
    }

    if (jurisdictionPolicy.cap_pct) {
      notes.push(`State cap of ${jurisdictionPolicy.cap_pct}% applies`);
    }

    return {
      allowed: true,
      warnings,
      notes,
    };
  }

  getEffectiveStateCap(country: Region, jurisdiction: string): number | null {
    const jurisdictionPolicy = policyService.getJurisdiction(country, jurisdiction);
    return jurisdictionPolicy?.cap_pct ?? null;
  }

  requiresEnhancedDisclosure(country: Region, jurisdiction: string): boolean {
    const jurisdictionPolicy = policyService.getJurisdiction(country, jurisdiction);
    return jurisdictionPolicy?.enhanced_disclosure ?? false;
  }

  requiresTotalInclusivePricing(country: Region, jurisdiction: string): boolean {
    const jurisdictionPolicy = policyService.getJurisdiction(country, jurisdiction);
    return jurisdictionPolicy?.presentation?.price_display === 'total_inclusive';
  }

  getJurisdictionDetails(country: Region, jurisdiction: string): JurisdictionPolicy | null {
    return policyService.getJurisdiction(country, jurisdiction) || null;
  }

  getAllowedJurisdictions(country: Region): JurisdictionPolicy[] {
    return policyService.getJurisdictionsByCountry(country)
      .filter((j) => j.status === 'ALLOWED');
  }

  getProhibitedJurisdictions(country?: Region): JurisdictionPolicy[] {
    return policyService.getProhibitedJurisdictions(country);
  }

  validateMerchantJurisdiction(merchant: MerchantConfig): ValidationResult {
    return this.validateJurisdiction(merchant.country, merchant.jurisdiction);
  }
}

export const jurisdictionService = new JurisdictionService();
export default JurisdictionService;
