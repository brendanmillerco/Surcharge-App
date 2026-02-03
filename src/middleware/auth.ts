import { Request, Response, NextFunction } from 'express';
import { merchantService, Merchant } from '../services/MerchantService';

export interface AuthenticatedRequest extends Request {
  merchant?: Merchant;
}

export const authMiddleware = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  // Check for Bearer token
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    const merchant = merchantService.verifyToken(token);
    if (merchant) {
      req.merchant = merchant;
      return next();
    }
  }

  // Check for API key
  const apiKey = req.headers['x-api-key'] as string;
  if (apiKey) {
    const merchant = merchantService.getMerchantByApiKey(apiKey);
    if (merchant) {
      req.merchant = merchant;
      return next();
    }
  }

  res.status(401).json({
    success: false,
    error: 'Authentication required. Provide Bearer token or X-API-Key header.',
    timestamp: new Date().toISOString(),
  });
};

export const optionalAuthMiddleware = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    const merchant = merchantService.verifyToken(token);
    if (merchant) {
      req.merchant = merchant;
    }
  }

  const apiKey = req.headers['x-api-key'] as string;
  if (apiKey && !req.merchant) {
    const merchant = merchantService.getMerchantByApiKey(apiKey);
    if (merchant) {
      req.merchant = merchant;
    }
  }

  next();
};
