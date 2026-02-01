import { Router, Request, Response } from 'express';
import { jurisdictionService } from '../services/JurisdictionService';
import { policyService } from '../services/PolicyService';
import { ApiResponse, JurisdictionPolicy, ValidationResult } from '../types';

const router = Router();

// Get all jurisdictions
router.get('/', (req: Request, res: Response) => {
  try {
    const { country } = req.query;

    let jurisdictions: JurisdictionPolicy[];
    if (country) {
      jurisdictions = policyService.getJurisdictionsByCountry(country as 'US' | 'CA');
    } else {
      jurisdictions = policyService.getAllJurisdictions();
    }

    const response: ApiResponse<JurisdictionPolicy[]> = {
      success: true,
      data: jurisdictions,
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

// Get prohibited jurisdictions
router.get('/prohibited', (req: Request, res: Response) => {
  try {
    const { country } = req.query;

    const jurisdictions = jurisdictionService.getProhibitedJurisdictions(
      country as 'US' | 'CA' | undefined
    );

    const response: ApiResponse<JurisdictionPolicy[]> = {
      success: true,
      data: jurisdictions,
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

// Get allowed jurisdictions
router.get('/allowed', (req: Request, res: Response) => {
  try {
    const { country } = req.query;

    if (!country) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Country parameter is required',
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(response);
    }

    const jurisdictions = jurisdictionService.getAllowedJurisdictions(
      country as 'US' | 'CA'
    );

    const response: ApiResponse<JurisdictionPolicy[]> = {
      success: true,
      data: jurisdictions,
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

// Validate a specific jurisdiction
router.get('/validate', (req: Request, res: Response) => {
  try {
    const { country, jurisdiction } = req.query;

    if (!country || !jurisdiction) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Both country and jurisdiction parameters are required',
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(response);
    }

    const validation = jurisdictionService.validateJurisdiction(
      country as 'US' | 'CA',
      jurisdiction as string
    );

    const response: ApiResponse<ValidationResult> = {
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

// Get jurisdiction details
router.get('/details', (req: Request, res: Response) => {
  try {
    const { country, jurisdiction } = req.query;

    if (!country || !jurisdiction) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Both country and jurisdiction parameters are required',
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(response);
    }

    const details = jurisdictionService.getJurisdictionDetails(
      country as 'US' | 'CA',
      jurisdiction as string
    );

    if (!details) {
      const response: ApiResponse<null> = {
        success: false,
        error: `Jurisdiction not found: ${jurisdiction}, ${country}`,
        timestamp: new Date().toISOString(),
      };
      return res.status(404).json(response);
    }

    const response: ApiResponse<JurisdictionPolicy> = {
      success: true,
      data: details,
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
