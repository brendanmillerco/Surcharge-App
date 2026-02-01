import { Router, Request, Response } from 'express';
import { disclosureService } from '../services/DisclosureService';
import { ApiResponse, DisclosureResult } from '../types';

const router = Router();

// Generate disclosures for a transaction
router.get('/generate', (req: Request, res: Response) => {
  try {
    const { brand, country, jurisdiction, surcharge_pct, surcharge_amount, is_ecommerce } = req.query;

    if (!brand || !country || !jurisdiction) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Parameters brand, country, and jurisdiction are required',
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(response);
    }

    const disclosures = disclosureService.generateDisclosures(
      brand as 'VISA' | 'MASTERCARD' | 'AMEX' | 'DISCOVER',
      country as 'US' | 'CA',
      jurisdiction as string,
      parseFloat(surcharge_pct as string) || 0,
      parseFloat(surcharge_amount as string) || 0,
      is_ecommerce === 'true'
    );

    const response: ApiResponse<DisclosureResult> = {
      success: true,
      data: disclosures,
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
});

// Get signage text
router.get('/signage', (req: Request, res: Response) => {
  try {
    const { brand, country, surcharge_pct, signage_type } = req.query;

    if (!brand || !country || !surcharge_pct || !signage_type) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Parameters brand, country, surcharge_pct, and signage_type are required',
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(response);
    }

    const text = disclosureService.generateSignageText(
      brand as 'VISA' | 'MASTERCARD' | 'AMEX' | 'DISCOVER',
      country as 'US' | 'CA',
      parseFloat(surcharge_pct as string),
      signage_type as 'entry' | 'pos' | 'ecom'
    );

    const response: ApiResponse<{ text: string }> = {
      success: true,
      data: { text },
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
});

// Validate a label
router.get('/validate-label', (req: Request, res: Response) => {
  try {
    const { label, brand, country } = req.query;

    if (!label || !brand || !country) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Parameters label, brand, and country are required',
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(response);
    }

    const validation = disclosureService.validateLabel(
      label as string,
      brand as 'VISA' | 'MASTERCARD' | 'AMEX' | 'DISCOVER',
      country as 'US' | 'CA'
    );

    const response: ApiResponse<typeof validation> = {
      success: true,
      data: validation,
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
});

// Get required disclosure locations
router.get('/locations', (req: Request, res: Response) => {
  try {
    const { brand, country, jurisdiction } = req.query;

    if (!brand || !country || !jurisdiction) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Parameters brand, country, and jurisdiction are required',
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(response);
    }

    const locations = disclosureService.getRequiredDisclosureLocations(
      brand as 'VISA' | 'MASTERCARD' | 'AMEX' | 'DISCOVER',
      country as 'US' | 'CA',
      jurisdiction as string
    );

    const response: ApiResponse<string[]> = {
      success: true,
      data: locations,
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
});

// Generate receipt text
router.get('/receipt-text', (req: Request, res: Response) => {
  try {
    const { label, amount, percentage, show_amount, show_percentage } = req.query;

    const text = disclosureService.generateReceiptText(
      (label as string) || 'Surcharge',
      parseFloat(amount as string) || 0,
      parseFloat(percentage as string) || 0,
      show_amount !== 'false',
      show_percentage === 'true'
    );

    const response: ApiResponse<{ text: string }> = {
      success: true,
      data: { text },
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
});

export default router;
