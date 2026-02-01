import {
  SurchargeRequest,
  SurchargeResult,
  ValidationResult,
  ComplianceCheckResult,
  MerchantConfig,
  CardBrand,
} from '../types';
import { jurisdictionService } from './JurisdictionService';
import { networkService } from './NetworkService';
import { disclosureService } from './DisclosureService';

class SurchargeEngine {
  calculateSurcharge(request: SurchargeRequest): SurchargeResult {
    const { merchant, transaction } = request;

    // Validate jurisdiction
    const jurisdictionValidation = jurisdictionService.validateJurisdiction(
      merchant.country,
      merchant.jurisdiction
    );

    // Validate network and card type
    const networkValidation = networkService.validateNetwork(
      transaction.card_brand,
      merchant.country,
      this.hasOverride(merchant, transaction.card_brand)
    );

    const cardTypeValidation = networkService.validateCardType(
      transaction.card_brand,
      transaction.card_type,
      merchant.country
    );

    // Combine validation results
    const validation = this.combineValidations([
      jurisdictionValidation,
      networkValidation,
      cardTypeValidation,
    ]);

    // If not allowed, return zero surcharge
    if (!validation.allowed || !merchant.surcharge_enabled) {
      return {
        allowed: validation.allowed,
        surcharge_applicable: false,
        base_amount: transaction.amount,
        surcharge_amount: 0,
        surcharge_pct: 0,
        total_amount: transaction.amount,
        effective_cap_pct: 0,
        validation,
        disclosures: disclosureService.generateDisclosures(
          transaction.card_brand,
          merchant.country,
          merchant.jurisdiction,
          0,
          0,
          transaction.is_ecommerce
        ),
      };
    }

    // Calculate effective cap
    const stateCap = jurisdictionService.getEffectiveStateCap(
      merchant.country,
      merchant.jurisdiction
    );

    const effectiveCap = networkService.getEffectiveCap(
      transaction.card_brand,
      merchant.country,
      merchant.mdr_pct,
      stateCap
    );

    // Determine actual surcharge percentage (capped)
    const requestedSurchargePct = merchant.surcharge_pct ?? merchant.mdr_pct;
    const actualSurchargePct = Math.min(requestedSurchargePct, effectiveCap);

    // Calculate amounts
    const surchargeAmount = this.roundToTwoDecimals(
      transaction.amount * (actualSurchargePct / 100)
    );
    const totalAmount = this.roundToTwoDecimals(
      transaction.amount + surchargeAmount
    );

    // Generate disclosures
    const disclosures = disclosureService.generateDisclosures(
      transaction.card_brand,
      merchant.country,
      merchant.jurisdiction,
      actualSurchargePct,
      surchargeAmount,
      transaction.is_ecommerce
    );

    // Add warnings if surcharge was capped
    if (requestedSurchargePct > effectiveCap) {
      validation.warnings.push(
        `Requested surcharge of ${requestedSurchargePct}% was capped to ${effectiveCap}%`
      );
    }

    return {
      allowed: true,
      surcharge_applicable: true,
      base_amount: transaction.amount,
      surcharge_amount: surchargeAmount,
      surcharge_pct: actualSurchargePct,
      total_amount: totalAmount,
      effective_cap_pct: effectiveCap,
      validation,
      disclosures,
    };
  }

  checkCompliance(merchant: MerchantConfig): ComplianceCheckResult {
    const issues: string[] = [];
    const recommendations: string[] = [];

    // Check jurisdiction
    const jurisdictionValidation = jurisdictionService.validateJurisdiction(
      merchant.country,
      merchant.jurisdiction
    );

    const jurisdictionAllowed = jurisdictionValidation.allowed;
    if (!jurisdictionAllowed) {
      issues.push(jurisdictionValidation.reason || 'Jurisdiction not allowed');
    }

    // Check each accepted network
    let networkAllowed = true;
    for (const brand of merchant.accepted_brands) {
      const networkValidation = networkService.validateMerchantNetwork(merchant, brand);
      if (!networkValidation.allowed) {
        issues.push(networkValidation.reason || `Network ${brand} not allowed`);
        networkAllowed = false;
      }
      recommendations.push(...networkValidation.warnings);
    }

    // Check surcharge percentage against caps
    let surchargeWithinCap = true;
    if (merchant.surcharge_enabled && merchant.surcharge_pct !== undefined) {
      const stateCap = jurisdictionService.getEffectiveStateCap(
        merchant.country,
        merchant.jurisdiction
      );

      for (const brand of merchant.accepted_brands) {
        const effectiveCap = networkService.getEffectiveCap(
          brand,
          merchant.country,
          merchant.mdr_pct,
          stateCap
        );

        if (merchant.surcharge_pct > effectiveCap) {
          issues.push(
            `Surcharge of ${merchant.surcharge_pct}% exceeds cap of ${effectiveCap}% for ${brand}`
          );
          surchargeWithinCap = false;
        }
      }
    }

    // Add recommendations for high-risk networks
    const highRiskNetworks = merchant.accepted_brands.filter(
      (brand) => networkService.getRiskLevel(brand, merchant.country) === 'HIGH'
    );

    if (highRiskNetworks.length > 0) {
      recommendations.push(
        `High-risk networks (${highRiskNetworks.join(', ')}) require additional compliance review`
      );
    }

    // Check for enhanced disclosure requirements
    if (jurisdictionService.requiresEnhancedDisclosure(merchant.country, merchant.jurisdiction)) {
      recommendations.push('Enhanced disclosure requirements apply - ensure signage at all entrances and POS');
    }

    if (jurisdictionService.requiresTotalInclusivePricing(merchant.country, merchant.jurisdiction)) {
      recommendations.push('Total-inclusive pricing required - incorporate surcharge into advertised price');
    }

    return {
      compliant: jurisdictionAllowed && networkAllowed && surchargeWithinCap && issues.length === 0,
      jurisdiction_allowed: jurisdictionAllowed,
      network_allowed: networkAllowed,
      card_type_allowed: true, // Card type is validated per transaction
      surcharge_within_cap: surchargeWithinCap,
      issues,
      recommendations,
    };
  }

  getMaxAllowedSurcharge(
    merchant: MerchantConfig,
    brand: CardBrand
  ): number {
    const stateCap = jurisdictionService.getEffectiveStateCap(
      merchant.country,
      merchant.jurisdiction
    );

    return networkService.getEffectiveCap(
      brand,
      merchant.country,
      merchant.mdr_pct,
      stateCap
    );
  }

  private hasOverride(merchant: MerchantConfig, brand: CardBrand): boolean {
    if (brand === 'AMEX') return merchant.amex_override ?? false;
    if (brand === 'DISCOVER') return merchant.discover_override ?? false;
    return false;
  }

  private combineValidations(validations: ValidationResult[]): ValidationResult {
    const warnings: string[] = [];
    const notes: string[] = [];

    for (const v of validations) {
      if (!v.allowed) {
        return {
          allowed: false,
          reason: v.reason,
          warnings: [...warnings, ...v.warnings],
          notes: [...notes, ...v.notes],
        };
      }
      warnings.push(...v.warnings);
      notes.push(...v.notes);
    }

    return {
      allowed: true,
      warnings,
      notes,
    };
  }

  private roundToTwoDecimals(value: number): number {
    return Math.round(value * 100) / 100;
  }
}

export const surchargeEngine = new SurchargeEngine();
export default SurchargeEngine;
