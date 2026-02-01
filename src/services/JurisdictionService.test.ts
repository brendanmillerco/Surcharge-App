import { jurisdictionService } from './JurisdictionService';

describe('JurisdictionService', () => {
  describe('validateJurisdiction', () => {
    it('should allow Texas', () => {
      const result = jurisdictionService.validateJurisdiction('US', 'Texas');
      expect(result.allowed).toBe(true);
    });

    it('should prohibit California', () => {
      const result = jurisdictionService.validateJurisdiction('US', 'California');
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('prohibited');
      expect(result.notes.length).toBeGreaterThan(0);
    });

    it('should prohibit Connecticut', () => {
      const result = jurisdictionService.validateJurisdiction('US', 'Connecticut');
      expect(result.allowed).toBe(false);
    });

    it('should prohibit Massachusetts', () => {
      const result = jurisdictionService.validateJurisdiction('US', 'Massachusetts');
      expect(result.allowed).toBe(false);
    });

    it('should prohibit Maine', () => {
      const result = jurisdictionService.validateJurisdiction('US', 'Maine');
      expect(result.allowed).toBe(false);
    });

    it('should add warning for enhanced disclosure in New York', () => {
      const result = jurisdictionService.validateJurisdiction('US', 'New York');
      expect(result.allowed).toBe(true);
      expect(result.warnings.some(w => w.includes('Enhanced disclosure'))).toBe(true);
      expect(result.warnings.some(w => w.includes('Total-inclusive'))).toBe(true);
    });

    it('should add note for Colorado state cap', () => {
      const result = jurisdictionService.validateJurisdiction('US', 'Colorado');
      expect(result.allowed).toBe(true);
      expect(result.notes.some(n => n.includes('2%'))).toBe(true);
    });

    it('should allow Canadian provinces', () => {
      const provinces = ['Ontario', 'British Columbia', 'Quebec', 'Alberta'];
      provinces.forEach(province => {
        const result = jurisdictionService.validateJurisdiction('CA', province);
        expect(result.allowed).toBe(true);
      });
    });

    it('should handle unknown jurisdiction', () => {
      const result = jurisdictionService.validateJurisdiction('US', 'Unknown State');
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('Unknown jurisdiction');
    });

    it('should handle case-insensitive jurisdiction names', () => {
      const result = jurisdictionService.validateJurisdiction('US', 'texas');
      expect(result.allowed).toBe(true);
    });
  });

  describe('getEffectiveStateCap', () => {
    it('should return 2 for Colorado', () => {
      const cap = jurisdictionService.getEffectiveStateCap('US', 'Colorado');
      expect(cap).toBe(2);
    });

    it('should return null for Texas (no state cap)', () => {
      const cap = jurisdictionService.getEffectiveStateCap('US', 'Texas');
      expect(cap).toBeNull();
    });

    it('should return null for Canadian provinces', () => {
      const cap = jurisdictionService.getEffectiveStateCap('CA', 'Ontario');
      expect(cap).toBeNull();
    });
  });

  describe('requiresEnhancedDisclosure', () => {
    it('should return true for New York', () => {
      expect(jurisdictionService.requiresEnhancedDisclosure('US', 'New York')).toBe(true);
    });

    it('should return true for Michigan', () => {
      expect(jurisdictionService.requiresEnhancedDisclosure('US', 'Michigan')).toBe(true);
    });

    it('should return true for Minnesota', () => {
      expect(jurisdictionService.requiresEnhancedDisclosure('US', 'Minnesota')).toBe(true);
    });

    it('should return false for Texas', () => {
      expect(jurisdictionService.requiresEnhancedDisclosure('US', 'Texas')).toBe(false);
    });
  });

  describe('requiresTotalInclusivePricing', () => {
    it('should return true for New York', () => {
      expect(jurisdictionService.requiresTotalInclusivePricing('US', 'New York')).toBe(true);
    });

    it('should return true for Minnesota', () => {
      expect(jurisdictionService.requiresTotalInclusivePricing('US', 'Minnesota')).toBe(true);
    });

    it('should return false for Texas', () => {
      expect(jurisdictionService.requiresTotalInclusivePricing('US', 'Texas')).toBe(false);
    });
  });

  describe('getProhibitedJurisdictions', () => {
    it('should return all prohibited US jurisdictions', () => {
      const prohibited = jurisdictionService.getProhibitedJurisdictions('US');
      const names = prohibited.map(j => j.jurisdiction);

      expect(names).toContain('California');
      expect(names).toContain('Connecticut');
      expect(names).toContain('Massachusetts');
      expect(names).toContain('Maine');
      expect(names).not.toContain('Texas');
    });

    it('should return empty array for Canada', () => {
      const prohibited = jurisdictionService.getProhibitedJurisdictions('CA');
      expect(prohibited).toHaveLength(0);
    });
  });

  describe('getAllowedJurisdictions', () => {
    it('should return all allowed US jurisdictions', () => {
      const allowed = jurisdictionService.getAllowedJurisdictions('US');
      const names = allowed.map(j => j.jurisdiction);

      expect(names).toContain('Texas');
      expect(names).toContain('New York');
      expect(names).not.toContain('California');
    });

    it('should return all Canadian provinces as allowed', () => {
      const allowed = jurisdictionService.getAllowedJurisdictions('CA');
      expect(allowed.length).toBeGreaterThan(0);
      allowed.forEach(j => {
        expect(j.status).toBe('ALLOWED');
      });
    });
  });
});
