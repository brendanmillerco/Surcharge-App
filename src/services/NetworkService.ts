import {
  NetworkPolicy,
  CardBrand,
  CardType,
  Region,
  ValidationResult,
  MerchantConfig,
} from '../types';
import { policyService } from './PolicyService';

class NetworkService {
  validateCardType(
    brand: CardBrand,
    cardType: CardType,
    region: Region
  ): ValidationResult {
    const warnings: string[] = [];
    const notes: string[] = [];

    const networkPolicy = policyService.getNetworkPolicy(brand, region);

    if (!networkPolicy) {
      return {
        allowed: false,
        reason: `Network policy not found for ${brand} in ${region}`,
        warnings,
        notes,
      };
    }

    if (networkPolicy.prohibited_card_types.includes(cardType)) {
      return {
        allowed: false,
        reason: `${cardType} cards cannot be surcharged for ${brand}`,
        warnings,
        notes: [`${brand} prohibits surcharging ${cardType} cards`],
      };
    }

    if (!networkPolicy.allowed_card_types.includes(cardType)) {
      return {
        allowed: false,
        reason: `${cardType} is not an allowed card type for surcharging on ${brand}`,
        warnings,
        notes,
      };
    }

    return {
      allowed: true,
      warnings,
      notes,
    };
  }

  validateNetwork(
    brand: CardBrand,
    region: Region,
    hasOverride: boolean = false
  ): ValidationResult {
    const warnings: string[] = [];
    const notes: string[] = [];

    const networkPolicy = policyService.getNetworkPolicy(brand, region);

    if (!networkPolicy) {
      return {
        allowed: false,
        reason: `Network policy not found for ${brand} in ${region}`,
        warnings,
        notes,
      };
    }

    // Check if network is high risk and requires override
    if (networkPolicy.default_behavior === 'BLOCK_UNLESS_OVERRIDE') {
      if (!hasOverride) {
        const note = networkPolicy.presentation.parity_note ||
          networkPolicy.presentation.level_playing_field_note ||
          `${brand} requires manual review and override for surcharging`;
        return {
          allowed: false,
          reason: `${brand} surcharging blocked - requires manual override`,
          warnings: [],
          notes: [note],
        };
      }
      warnings.push(`${brand} surcharging enabled with manual override - ensure compliance with parity requirements`);
    }

    if (networkPolicy.risk_level === 'HIGH') {
      warnings.push(`${brand} is a high-risk network for surcharging`);
    }

    // Add parity notes
    if (networkPolicy.cap.parity_required) {
      notes.push('Parity required: Same surcharge terms must apply across all accepted brands');
    }

    if (networkPolicy.cap.level_playing_field) {
      notes.push('Level playing field: All competing card brands must also be surcharged');
    }

    return {
      allowed: true,
      warnings,
      notes,
    };
  }

  getNetworkCap(brand: CardBrand, region: Region): number | null {
    const networkPolicy = policyService.getNetworkPolicy(brand, region);
    return networkPolicy?.cap.network_cap_pct ?? null;
  }

  getEffectiveCap(
    brand: CardBrand,
    region: Region,
    merchantMdr: number,
    stateCap?: number | null
  ): number {
    const networkPolicy = policyService.getNetworkPolicy(brand, region);

    if (!networkPolicy) {
      return 0;
    }

    let effectiveCap = Number.MAX_VALUE;

    // Apply network cap if exists
    if (networkPolicy.cap.network_cap_pct !== null) {
      effectiveCap = Math.min(effectiveCap, networkPolicy.cap.network_cap_pct);
    }

    // Apply MDR cap if required
    if (networkPolicy.cap.mdr_cap) {
      effectiveCap = Math.min(effectiveCap, merchantMdr);
    }

    // Apply state cap if exists
    if (stateCap !== null && stateCap !== undefined) {
      effectiveCap = Math.min(effectiveCap, stateCap);
    }

    return effectiveCap === Number.MAX_VALUE ? merchantMdr : effectiveCap;
  }

  getNoticeRequirements(brand: CardBrand, region: Region) {
    const networkPolicy = policyService.getNetworkPolicy(brand, region);
    return networkPolicy?.notices ?? null;
  }

  getDisclosureRequirements(brand: CardBrand, region: Region) {
    const networkPolicy = policyService.getNetworkPolicy(brand, region);
    return networkPolicy?.disclosures ?? null;
  }

  getPresentationRequirements(brand: CardBrand, region: Region) {
    const networkPolicy = policyService.getNetworkPolicy(brand, region);
    return networkPolicy?.presentation ?? null;
  }

  getProhibitedLabels(brand: CardBrand, region: Region): string[] {
    const networkPolicy = policyService.getNetworkPolicy(brand, region);
    return networkPolicy?.presentation?.prohibited_labels ?? [];
  }

  getRiskLevel(brand: CardBrand, region: Region): string {
    const networkPolicy = policyService.getNetworkPolicy(brand, region);
    return networkPolicy?.risk_level ?? 'UNKNOWN';
  }

  validateMerchantNetwork(
    merchant: MerchantConfig,
    brand: CardBrand
  ): ValidationResult {
    const hasOverride =
      (brand === 'AMEX' && merchant.amex_override) ||
      (brand === 'DISCOVER' && merchant.discover_override);

    return this.validateNetwork(brand, merchant.country, hasOverride);
  }

  getNetworkDetails(brand: CardBrand, region: Region): NetworkPolicy | null {
    return policyService.getNetworkPolicy(brand, region) || null;
  }

  getAllNetworks(region: Region): NetworkPolicy[] {
    return policyService.getNetworkPolicies(region);
  }
}

export const networkService = new NetworkService();
export default NetworkService;
