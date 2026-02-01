import { disclosureService } from './DisclosureService';

describe('DisclosureService', () => {
  describe('generateDisclosures', () => {
    it('should generate all required disclosures for VISA US', () => {
      const disclosures = disclosureService.generateDisclosures(
        'VISA',
        'US',
        'Texas',
        2.5,
        2.5,
        false
      );

      expect(disclosures.entry_required).toBe(true);
      expect(disclosures.pos_required).toBe(true);
      expect(disclosures.ecom_required).toBe(true);
      expect(disclosures.receipt_required).toBe(true);
    });

    it('should include prohibited labels', () => {
      const disclosures = disclosureService.generateDisclosures(
        'VISA',
        'US',
        'Texas',
        2.5,
        2.5,
        false
      );

      expect(disclosures.prohibited_labels).toContain('non-cash adjustment');
      expect(disclosures.prohibited_labels).toContain('processing fee');
    });

    it('should generate receipt text with dollar amount', () => {
      const disclosures = disclosureService.generateDisclosures(
        'VISA',
        'US',
        'Texas',
        2.5,
        2.5,
        false
      );

      expect(disclosures.receipt_text).toContain('$2.50');
      expect(disclosures.receipt_text).toContain('Surcharge');
    });

    it('should add special notes for enhanced disclosure jurisdictions', () => {
      const disclosures = disclosureService.generateDisclosures(
        'VISA',
        'US',
        'New York',
        2.5,
        2.5,
        false
      );

      expect(disclosures.special_notes.some(n => n.includes('Enhanced disclosure'))).toBe(true);
    });

    it('should include parity note for AMEX', () => {
      const disclosures = disclosureService.generateDisclosures(
        'AMEX',
        'US',
        'Texas',
        2.5,
        2.5,
        false
      );

      expect(disclosures.special_notes.some(n => n.includes('Amex') || n.includes('equally'))).toBe(true);
    });
  });

  describe('generateSignageText', () => {
    it('should generate entry signage text', () => {
      const text = disclosureService.generateSignageText('VISA', 'US', 2.5, 'entry');
      expect(text).toContain('2.5%');
      expect(text).toContain('surcharge');
    });

    it('should generate POS signage text', () => {
      const text = disclosureService.generateSignageText('MASTERCARD', 'US', 3, 'pos');
      expect(text).toContain('3%');
      expect(text).toContain('Surcharge');
    });

    it('should generate ecom signage text with cancel option', () => {
      const text = disclosureService.generateSignageText('VISA', 'US', 2.5, 'ecom');
      expect(text).toContain('2.5%');
      expect(text).toContain('cancel');
    });
  });

  describe('generateReceiptText', () => {
    it('should generate text with dollar amount only', () => {
      const text = disclosureService.generateReceiptText('Surcharge', 2.5, 2.5, true, false);
      expect(text).toBe('Surcharge: $2.50');
    });

    it('should generate text with percentage only', () => {
      const text = disclosureService.generateReceiptText('Surcharge', 2.5, 2.5, false, true);
      expect(text).toBe('Surcharge: 2.5%');
    });

    it('should generate text with both amount and percentage', () => {
      const text = disclosureService.generateReceiptText('Surcharge', 2.5, 2.5, true, true);
      expect(text).toBe('Surcharge: $2.50 (2.5%)');
    });

    it('should capitalize custom labels', () => {
      const text = disclosureService.generateReceiptText('credit card surcharge', 1.5, 1.5, true, false);
      expect(text).toBe('Credit card surcharge: $1.50');
    });
  });

  describe('validateLabel', () => {
    it('should accept valid surcharge label', () => {
      const result = disclosureService.validateLabel('surcharge', 'VISA', 'US');
      expect(result.valid).toBe(true);
    });

    it('should reject non-cash adjustment label', () => {
      const result = disclosureService.validateLabel('non-cash adjustment', 'VISA', 'US');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('non-cash adjustment');
    });

    it('should reject processing fee label', () => {
      const result = disclosureService.validateLabel('Processing Fee', 'MASTERCARD', 'US');
      expect(result.valid).toBe(false);
    });

    it('should reject card fee label', () => {
      const result = disclosureService.validateLabel('Card Fee', 'VISA', 'US');
      expect(result.valid).toBe(false);
    });

    it('should reject labels containing prohibited terms', () => {
      const result = disclosureService.validateLabel('Credit Card Processing Fee Applied', 'VISA', 'US');
      expect(result.valid).toBe(false);
    });
  });

  describe('getRequiredDisclosureLocations', () => {
    it('should return all standard locations for VISA US', () => {
      const locations = disclosureService.getRequiredDisclosureLocations('VISA', 'US', 'Texas');

      expect(locations).toContain('store_entrance');
      expect(locations).toContain('point_of_sale');
      expect(locations).toContain('website_homepage');
      expect(locations).toContain('checkout_page');
      expect(locations).toContain('receipt');
    });

    it('should include enhanced locations for Michigan', () => {
      const locations = disclosureService.getRequiredDisclosureLocations('VISA', 'US', 'Michigan');

      expect(locations).toContain('all_entrances');
      expect(locations).toContain('all_pos_terminals');
    });
  });
});
