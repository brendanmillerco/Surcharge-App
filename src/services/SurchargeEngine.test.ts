import { surchargeEngine } from './SurchargeEngine';
import { SurchargeRequest, MerchantConfig } from '../types';

describe('SurchargeEngine', () => {
  const baseMerchant: MerchantConfig = {
    merchant_id: 'TEST001',
    name: 'Test Merchant',
    country: 'US',
    jurisdiction: 'Texas',
    mdr_pct: 2.5,
    accepted_brands: ['VISA', 'MASTERCARD'],
    surcharge_enabled: true,
    surcharge_pct: 2.5,
  };

  describe('calculateSurcharge', () => {
    it('should calculate surcharge for allowed transaction', () => {
      const request: SurchargeRequest = {
        merchant: baseMerchant,
        transaction: {
          amount: 100,
          card_brand: 'VISA',
          card_type: 'CREDIT',
          is_ecommerce: false,
        },
      };

      const result = surchargeEngine.calculateSurcharge(request);

      expect(result.allowed).toBe(true);
      expect(result.surcharge_applicable).toBe(true);
      expect(result.base_amount).toBe(100);
      expect(result.surcharge_amount).toBe(2.5);
      expect(result.total_amount).toBe(102.5);
      expect(result.surcharge_pct).toBe(2.5);
    });

    it('should block debit card surcharges', () => {
      const request: SurchargeRequest = {
        merchant: baseMerchant,
        transaction: {
          amount: 100,
          card_brand: 'VISA',
          card_type: 'DEBIT',
          is_ecommerce: false,
        },
      };

      const result = surchargeEngine.calculateSurcharge(request);

      expect(result.allowed).toBe(false);
      expect(result.surcharge_applicable).toBe(false);
      expect(result.surcharge_amount).toBe(0);
    });

    it('should block prepaid card surcharges', () => {
      const request: SurchargeRequest = {
        merchant: baseMerchant,
        transaction: {
          amount: 100,
          card_brand: 'MASTERCARD',
          card_type: 'PREPAID',
          is_ecommerce: false,
        },
      };

      const result = surchargeEngine.calculateSurcharge(request);

      expect(result.allowed).toBe(false);
      expect(result.surcharge_applicable).toBe(false);
    });

    it('should block surcharges in prohibited jurisdictions', () => {
      const request: SurchargeRequest = {
        merchant: { ...baseMerchant, jurisdiction: 'California' },
        transaction: {
          amount: 100,
          card_brand: 'VISA',
          card_type: 'CREDIT',
          is_ecommerce: false,
        },
      };

      const result = surchargeEngine.calculateSurcharge(request);

      expect(result.allowed).toBe(false);
      expect(result.surcharge_applicable).toBe(false);
      expect(result.validation.notes).toContain(
        'Banned effective July 1, 2024 under SB 478 (junk fee statute). Cash discounts remain legal.'
      );
    });

    it('should cap surcharge at network limit', () => {
      const request: SurchargeRequest = {
        merchant: { ...baseMerchant, surcharge_pct: 5, mdr_pct: 5 },
        transaction: {
          amount: 100,
          card_brand: 'VISA',
          card_type: 'CREDIT',
          is_ecommerce: false,
        },
      };

      const result = surchargeEngine.calculateSurcharge(request);

      expect(result.allowed).toBe(true);
      expect(result.surcharge_pct).toBe(3); // VISA US cap is 3%
      expect(result.surcharge_amount).toBe(3);
      expect(result.validation.warnings).toContain(
        'Requested surcharge of 5% was capped to 3%'
      );
    });

    it('should apply state cap when lower than network cap', () => {
      const request: SurchargeRequest = {
        merchant: { ...baseMerchant, jurisdiction: 'Colorado', surcharge_pct: 3, mdr_pct: 3 },
        transaction: {
          amount: 100,
          card_brand: 'VISA',
          card_type: 'CREDIT',
          is_ecommerce: false,
        },
      };

      const result = surchargeEngine.calculateSurcharge(request);

      expect(result.allowed).toBe(true);
      expect(result.surcharge_pct).toBe(2); // Colorado cap is 2%
      expect(result.effective_cap_pct).toBe(2);
    });

    it('should apply MDR cap when lower than network cap', () => {
      const request: SurchargeRequest = {
        merchant: { ...baseMerchant, surcharge_pct: 3, mdr_pct: 1.5 },
        transaction: {
          amount: 100,
          card_brand: 'VISA',
          card_type: 'CREDIT',
          is_ecommerce: false,
        },
      };

      const result = surchargeEngine.calculateSurcharge(request);

      expect(result.allowed).toBe(true);
      expect(result.surcharge_pct).toBe(1.5);
      expect(result.effective_cap_pct).toBe(1.5);
    });

    it('should block AMEX without override', () => {
      const request: SurchargeRequest = {
        merchant: baseMerchant,
        transaction: {
          amount: 100,
          card_brand: 'AMEX',
          card_type: 'CREDIT',
          is_ecommerce: false,
        },
      };

      const result = surchargeEngine.calculateSurcharge(request);

      expect(result.allowed).toBe(false);
      expect(result.validation.reason).toContain('requires manual override');
    });

    it('should allow AMEX with override', () => {
      const request: SurchargeRequest = {
        merchant: { ...baseMerchant, amex_override: true },
        transaction: {
          amount: 100,
          card_brand: 'AMEX',
          card_type: 'CREDIT',
          is_ecommerce: false,
        },
      };

      const result = surchargeEngine.calculateSurcharge(request);

      expect(result.allowed).toBe(true);
      expect(result.surcharge_applicable).toBe(true);
    });

    it('should return zero surcharge when disabled', () => {
      const request: SurchargeRequest = {
        merchant: { ...baseMerchant, surcharge_enabled: false },
        transaction: {
          amount: 100,
          card_brand: 'VISA',
          card_type: 'CREDIT',
          is_ecommerce: false,
        },
      };

      const result = surchargeEngine.calculateSurcharge(request);

      expect(result.surcharge_applicable).toBe(false);
      expect(result.surcharge_amount).toBe(0);
      expect(result.total_amount).toBe(100);
    });

    it('should handle Canadian transactions', () => {
      const request: SurchargeRequest = {
        merchant: { ...baseMerchant, country: 'CA', jurisdiction: 'Ontario' },
        transaction: {
          amount: 100,
          card_brand: 'VISA',
          card_type: 'CREDIT',
          is_ecommerce: false,
        },
      };

      const result = surchargeEngine.calculateSurcharge(request);

      expect(result.allowed).toBe(true);
      expect(result.effective_cap_pct).toBe(2.4); // Canada VISA cap is 2.4%
    });
  });

  describe('checkCompliance', () => {
    it('should return compliant for valid merchant', () => {
      const result = surchargeEngine.checkCompliance(baseMerchant);

      expect(result.compliant).toBe(true);
      expect(result.jurisdiction_allowed).toBe(true);
      expect(result.network_allowed).toBe(true);
      expect(result.surcharge_within_cap).toBe(true);
      expect(result.issues).toHaveLength(0);
    });

    it('should flag prohibited jurisdiction', () => {
      const merchant = { ...baseMerchant, jurisdiction: 'Connecticut' };
      const result = surchargeEngine.checkCompliance(merchant);

      expect(result.compliant).toBe(false);
      expect(result.jurisdiction_allowed).toBe(false);
      expect(result.issues.length).toBeGreaterThan(0);
    });

    it('should flag surcharge exceeding cap', () => {
      const merchant = { ...baseMerchant, surcharge_pct: 5, mdr_pct: 5 };
      const result = surchargeEngine.checkCompliance(merchant);

      expect(result.compliant).toBe(false);
      expect(result.surcharge_within_cap).toBe(false);
    });

    it('should add recommendations for high-risk networks', () => {
      const merchant = {
        ...baseMerchant,
        accepted_brands: ['VISA', 'AMEX'] as ('VISA' | 'AMEX')[],
      };
      const result = surchargeEngine.checkCompliance(merchant);

      expect(result.recommendations.some(r => r.includes('High-risk'))).toBe(true);
    });

    it('should recommend enhanced disclosure for Michigan', () => {
      const merchant = { ...baseMerchant, jurisdiction: 'Michigan' };
      const result = surchargeEngine.checkCompliance(merchant);

      expect(result.recommendations.some(r => r.includes('Enhanced disclosure'))).toBe(true);
    });
  });

  describe('getMaxAllowedSurcharge', () => {
    it('should return network cap for VISA US', () => {
      const max = surchargeEngine.getMaxAllowedSurcharge(baseMerchant, 'VISA');
      expect(max).toBe(2.5); // MDR is 2.5%, network cap is 3%, so MDR applies
    });

    it('should apply state cap for Colorado', () => {
      const merchant = { ...baseMerchant, jurisdiction: 'Colorado', mdr_pct: 3 };
      const max = surchargeEngine.getMaxAllowedSurcharge(merchant, 'VISA');
      expect(max).toBe(2); // Colorado cap is 2%
    });
  });
});
