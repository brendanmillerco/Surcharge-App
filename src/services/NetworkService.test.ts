import { networkService } from './NetworkService';

describe('NetworkService', () => {
  describe('validateCardType', () => {
    it('should allow credit cards for VISA', () => {
      const result = networkService.validateCardType('VISA', 'CREDIT', 'US');
      expect(result.allowed).toBe(true);
    });

    it('should prohibit debit cards for VISA', () => {
      const result = networkService.validateCardType('VISA', 'DEBIT', 'US');
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('DEBIT');
    });

    it('should prohibit prepaid cards for MASTERCARD', () => {
      const result = networkService.validateCardType('MASTERCARD', 'PREPAID', 'US');
      expect(result.allowed).toBe(false);
    });

    it('should allow credit cards for AMEX', () => {
      const result = networkService.validateCardType('AMEX', 'CREDIT', 'US');
      expect(result.allowed).toBe(true);
    });
  });

  describe('validateNetwork', () => {
    it('should allow VISA without override', () => {
      const result = networkService.validateNetwork('VISA', 'US', false);
      expect(result.allowed).toBe(true);
    });

    it('should allow MASTERCARD without override', () => {
      const result = networkService.validateNetwork('MASTERCARD', 'US', false);
      expect(result.allowed).toBe(true);
    });

    it('should block AMEX without override', () => {
      const result = networkService.validateNetwork('AMEX', 'US', false);
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('manual override');
    });

    it('should allow AMEX with override', () => {
      const result = networkService.validateNetwork('AMEX', 'US', true);
      expect(result.allowed).toBe(true);
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should block DISCOVER without override', () => {
      const result = networkService.validateNetwork('DISCOVER', 'US', false);
      expect(result.allowed).toBe(false);
    });

    it('should allow DISCOVER with override', () => {
      const result = networkService.validateNetwork('DISCOVER', 'US', true);
      expect(result.allowed).toBe(true);
    });
  });

  describe('getNetworkCap', () => {
    it('should return 3% for VISA US', () => {
      const cap = networkService.getNetworkCap('VISA', 'US');
      expect(cap).toBe(3);
    });

    it('should return 4% for MASTERCARD US', () => {
      const cap = networkService.getNetworkCap('MASTERCARD', 'US');
      expect(cap).toBe(4);
    });

    it('should return null for AMEX US', () => {
      const cap = networkService.getNetworkCap('AMEX', 'US');
      expect(cap).toBeNull();
    });

    it('should return 2.4% for VISA CA', () => {
      const cap = networkService.getNetworkCap('VISA', 'CA');
      expect(cap).toBe(2.4);
    });

    it('should return 2.4% for MASTERCARD CA', () => {
      const cap = networkService.getNetworkCap('MASTERCARD', 'CA');
      expect(cap).toBe(2.4);
    });
  });

  describe('getEffectiveCap', () => {
    it('should use network cap when MDR is higher', () => {
      const cap = networkService.getEffectiveCap('VISA', 'US', 5, null);
      expect(cap).toBe(3); // VISA cap is 3%
    });

    it('should use MDR when lower than network cap', () => {
      const cap = networkService.getEffectiveCap('VISA', 'US', 2, null);
      expect(cap).toBe(2);
    });

    it('should use state cap when lowest', () => {
      const cap = networkService.getEffectiveCap('VISA', 'US', 3, 2);
      expect(cap).toBe(2);
    });

    it('should handle null network cap with MDR', () => {
      const cap = networkService.getEffectiveCap('AMEX', 'US', 2.5, null);
      expect(cap).toBe(2.5);
    });
  });

  describe('getRiskLevel', () => {
    it('should return LOW for VISA', () => {
      expect(networkService.getRiskLevel('VISA', 'US')).toBe('LOW');
    });

    it('should return LOW for MASTERCARD', () => {
      expect(networkService.getRiskLevel('MASTERCARD', 'US')).toBe('LOW');
    });

    it('should return HIGH for AMEX', () => {
      expect(networkService.getRiskLevel('AMEX', 'US')).toBe('HIGH');
    });

    it('should return HIGH for DISCOVER', () => {
      expect(networkService.getRiskLevel('DISCOVER', 'US')).toBe('HIGH');
    });
  });

  describe('getProhibitedLabels', () => {
    it('should return prohibited labels for VISA US', () => {
      const labels = networkService.getProhibitedLabels('VISA', 'US');
      expect(labels).toContain('non-cash adjustment');
      expect(labels).toContain('processing fee');
      expect(labels).toContain('card fee');
    });

    it('should return prohibited labels for MASTERCARD US', () => {
      const labels = networkService.getProhibitedLabels('MASTERCARD', 'US');
      expect(labels.length).toBeGreaterThan(0);
    });
  });

  describe('getNetworkDetails', () => {
    it('should return full policy for VISA US', () => {
      const policy = networkService.getNetworkDetails('VISA', 'US');
      expect(policy).not.toBeNull();
      expect(policy?.brand).toBe('VISA');
      expect(policy?.region).toBe('US');
      expect(policy?.cap.network_cap_pct).toBe(3);
    });

    it('should return null for invalid combination', () => {
      const policy = networkService.getNetworkDetails('VISA' as any, 'UK' as any);
      expect(policy).toBeNull();
    });
  });
});
