import { Router, Request, Response } from 'express';
import { networkService } from '../services/NetworkService';
import { policyService } from '../services/PolicyService';
import { ApiResponse, NetworkPolicy, ValidationResult } from '../types';

const router = Router();

// Get all network policies
router.get('/', (req: Request, res: Response) => {
  try {
    const { region } = req.query;

    let networks: NetworkPolicy[];
    if (region) {
      networks = policyService.getNetworkPolicies(region as 'US' | 'CA');
    } else {
      networks = policyService.getAllNetworkPolicies();
    }

    const response: ApiResponse<NetworkPolicy[]> = {
      success: true,
      data: networks,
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

// Get network policy by brand and region
router.get('/details', (req: Request, res: Response) => {
  try {
    const { brand, region } = req.query;

    if (!brand || !region) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Both brand and region parameters are required',
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(response);
    }

    const network = networkService.getNetworkDetails(
      brand as 'VISA' | 'MASTERCARD' | 'AMEX' | 'DISCOVER',
      region as 'US' | 'CA'
    );

    if (!network) {
      const response: ApiResponse<null> = {
        success: false,
        error: `Network not found: ${brand} in ${region}`,
        timestamp: new Date().toISOString(),
      };
      return res.status(404).json(response);
    }

    const response: ApiResponse<NetworkPolicy> = {
      success: true,
      data: network,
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

// Validate card type for network
router.get('/validate-card', (req: Request, res: Response) => {
  try {
    const { brand, card_type, region } = req.query;

    if (!brand || !card_type || !region) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Parameters brand, card_type, and region are required',
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(response);
    }

    const validation = networkService.validateCardType(
      brand as 'VISA' | 'MASTERCARD' | 'AMEX' | 'DISCOVER',
      card_type as 'CREDIT' | 'DEBIT' | 'PREPAID',
      region as 'US' | 'CA'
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

// Get network cap
router.get('/cap', (req: Request, res: Response) => {
  try {
    const { brand, region, mdr_pct, state_cap } = req.query;

    if (!brand || !region) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Parameters brand and region are required',
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(response);
    }

    const networkCap = networkService.getNetworkCap(
      brand as 'VISA' | 'MASTERCARD' | 'AMEX' | 'DISCOVER',
      region as 'US' | 'CA'
    );

    let effectiveCap: number | null = null;
    if (mdr_pct) {
      effectiveCap = networkService.getEffectiveCap(
        brand as 'VISA' | 'MASTERCARD' | 'AMEX' | 'DISCOVER',
        region as 'US' | 'CA',
        parseFloat(mdr_pct as string),
        state_cap ? parseFloat(state_cap as string) : null
      );
    }

    const response: ApiResponse<{ network_cap_pct: number | null; effective_cap_pct: number | null }> = {
      success: true,
      data: {
        network_cap_pct: networkCap,
        effective_cap_pct: effectiveCap,
      },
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

// Get high-risk networks
router.get('/high-risk', (req: Request, res: Response) => {
  try {
    const { region } = req.query;

    if (!region) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Region parameter is required',
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(response);
    }

    const networks = policyService.getHighRiskNetworks(region as 'US' | 'CA');

    const response: ApiResponse<NetworkPolicy[]> = {
      success: true,
      data: networks,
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

// Get prohibited labels
router.get('/prohibited-labels', (req: Request, res: Response) => {
  try {
    const { brand, region } = req.query;

    if (!brand || !region) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Both brand and region parameters are required',
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(response);
    }

    const labels = networkService.getProhibitedLabels(
      brand as 'VISA' | 'MASTERCARD' | 'AMEX' | 'DISCOVER',
      region as 'US' | 'CA'
    );

    const response: ApiResponse<string[]> = {
      success: true,
      data: labels,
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
