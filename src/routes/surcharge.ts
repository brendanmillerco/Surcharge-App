import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { surchargeEngine } from '../services/SurchargeEngine';
import { SurchargeRequest, ApiResponse, SurchargeResult, MerchantConfig } from '../types';

const router = Router();

// Validation middleware for surcharge calculation
const validateSurchargeRequest = [
  body('merchant.merchant_id').isString().notEmpty(),
  body('merchant.name').isString().notEmpty(),
  body('merchant.country').isIn(['US', 'CA']),
  body('merchant.jurisdiction').isString().notEmpty(),
  body('merchant.mdr_pct').isFloat({ min: 0, max: 10 }),
  body('merchant.accepted_brands').isArray().notEmpty(),
  body('merchant.surcharge_enabled').isBoolean(),
  body('transaction.amount').isFloat({ min: 0 }),
  body('transaction.card_brand').isIn(['VISA', 'MASTERCARD', 'AMEX', 'DISCOVER']),
  body('transaction.card_type').isIn(['CREDIT', 'DEBIT', 'PREPAID']),
  body('transaction.is_ecommerce').isBoolean(),
];

// Validation middleware for compliance check
const validateComplianceRequest = [
  body('merchant_id').isString().notEmpty(),
  body('name').isString().notEmpty(),
  body('country').isIn(['US', 'CA']),
  body('jurisdiction').isString().notEmpty(),
  body('mdr_pct').isFloat({ min: 0, max: 10 }),
  body('accepted_brands').isArray().notEmpty(),
  body('surcharge_enabled').isBoolean(),
];

// Calculate surcharge for a transaction
router.post(
  '/calculate',
  validateSurchargeRequest,
  (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Validation failed: ' + errors.array().map(e => e.msg).join(', '),
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(response);
    }

    try {
      const request: SurchargeRequest = req.body;
      const result = surchargeEngine.calculateSurcharge(request);

      const response: ApiResponse<SurchargeResult> = {
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      };

      res.json(response);
    } catch (error) {
      const response: ApiResponse<null> = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };
      res.status(500).json(response);
    }
  }
);

// Check merchant compliance
router.post(
  '/compliance',
  validateComplianceRequest,
  (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Validation failed: ' + errors.array().map(e => e.msg).join(', '),
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(response);
    }

    try {
      const merchant: MerchantConfig = req.body;
      const result = surchargeEngine.checkCompliance(merchant);

      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      };

      res.json(response);
    } catch (error) {
      const response: ApiResponse<null> = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };
      res.status(500).json(response);
    }
  }
);

// Get maximum allowed surcharge for a merchant/brand combination
router.get(
  '/max-surcharge',
  (req: Request, res: Response) => {
    try {
      const { merchant_id, country, jurisdiction, mdr_pct, brand } = req.query;

      if (!country || !jurisdiction || !mdr_pct || !brand) {
        const response: ApiResponse<null> = {
          success: false,
          error: 'Missing required query parameters: country, jurisdiction, mdr_pct, brand',
          timestamp: new Date().toISOString(),
        };
        return res.status(400).json(response);
      }

      const merchant: MerchantConfig = {
        merchant_id: (merchant_id as string) || 'query',
        name: 'Query Merchant',
        country: country as 'US' | 'CA',
        jurisdiction: jurisdiction as string,
        mdr_pct: parseFloat(mdr_pct as string),
        accepted_brands: [brand as 'VISA' | 'MASTERCARD' | 'AMEX' | 'DISCOVER'],
        surcharge_enabled: true,
      };

      const maxSurcharge = surchargeEngine.getMaxAllowedSurcharge(
        merchant,
        brand as 'VISA' | 'MASTERCARD' | 'AMEX' | 'DISCOVER'
      );

      const response: ApiResponse<{ max_surcharge_pct: number }> = {
        success: true,
        data: { max_surcharge_pct: maxSurcharge },
        timestamp: new Date().toISOString(),
      };

      res.json(response);
    } catch (error) {
      const response: ApiResponse<null> = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };
      res.status(500).json(response);
    }
  }
);

export default router;
