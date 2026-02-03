import { Router, Response } from 'express';
import { merchantService } from '../services/MerchantService';
import { transactionService } from '../services/TransactionService';
import { complianceService } from '../services/ComplianceService';
import { snippetService } from '../services/SnippetService';
import { surchargeEngine } from '../services/SurchargeEngine';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth';
import { ApiResponse } from '../types';

const router = Router();

// Public routes - registration and login
router.post('/register', async (req, res: Response) => {
  try {
    const { email, password, business_name, country, jurisdiction, mdr_pct, surcharge_pct, accepted_brands } = req.body;

    if (!email || !password || !business_name || !jurisdiction || !mdr_pct) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: email, password, business_name, jurisdiction, mdr_pct',
        timestamp: new Date().toISOString(),
      });
    }

    const result = await merchantService.register({
      email,
      password,
      business_name,
      country: country || 'US',
      jurisdiction,
      mdr_pct,
      surcharge_pct,
      accepted_brands,
    });

    res.status(201).json({
      success: true,
      data: {
        merchant: result.merchant,
        token: result.token,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error instanceof Error ? error.message : 'Registration failed',
      timestamp: new Date().toISOString(),
    });
  }
});

router.post('/login', async (req, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email and password are required',
        timestamp: new Date().toISOString(),
      });
    }

    const result = await merchantService.login(email, password);

    res.json({
      success: true,
      data: {
        merchant: result.merchant,
        token: result.token,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      error: error instanceof Error ? error.message : 'Login failed',
      timestamp: new Date().toISOString(),
    });
  }
});

// Protected routes - require authentication
router.get('/me', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  res.json({
    success: true,
    data: req.merchant,
    timestamp: new Date().toISOString(),
  });
});

router.put('/me', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const updated = merchantService.updateMerchant(req.merchant!.id, req.body);
    res.json({
      success: true,
      data: updated,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error instanceof Error ? error.message : 'Update failed',
      timestamp: new Date().toISOString(),
    });
  }
});

router.post('/regenerate-api-key', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const newApiKey = merchantService.regenerateApiKey(req.merchant!.id);
  res.json({
    success: true,
    data: { api_key: newApiKey },
    timestamp: new Date().toISOString(),
  });
});

// Dashboard and reporting
router.get('/dashboard', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const stats = transactionService.getDashboardStats(req.merchant!.id);
  const compliance = complianceService.checkCompliance(req.merchant!);

  res.json({
    success: true,
    data: {
      merchant: req.merchant,
      stats,
      compliance,
    },
    timestamp: new Date().toISOString(),
  });
});

router.get('/transactions', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 100;
  const offset = parseInt(req.query.offset as string) || 0;

  const transactions = transactionService.getMerchantTransactions(req.merchant!.id, limit, offset);

  res.json({
    success: true,
    data: transactions,
    timestamp: new Date().toISOString(),
  });
});

router.get('/reports/summary', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { start_date, end_date } = req.query;

  const summary = transactionService.getReportSummary(
    req.merchant!.id,
    start_date as string,
    end_date as string
  );

  res.json({
    success: true,
    data: summary,
    timestamp: new Date().toISOString(),
  });
});

router.get('/reports/monthly', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const year = parseInt(req.query.year as string) || new Date().getFullYear();
  const reports = transactionService.getMonthlyReport(req.merchant!.id, year);

  res.json({
    success: true,
    data: reports,
    timestamp: new Date().toISOString(),
  });
});

// Compliance
router.get('/compliance', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const status = complianceService.checkCompliance(req.merchant!);

  res.json({
    success: true,
    data: status,
    timestamp: new Date().toISOString(),
  });
});

router.get('/compliance/events', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 50;
  const events = complianceService.getAllEvents(req.merchant!.id, limit);

  res.json({
    success: true,
    data: events,
    timestamp: new Date().toISOString(),
  });
});

router.post('/compliance/events/:id/resolve', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const event = complianceService.resolveEvent(req.params.id);

  if (!event) {
    return res.status(404).json({
      success: false,
      error: 'Event not found',
      timestamp: new Date().toISOString(),
    });
  }

  res.json({
    success: true,
    data: event,
    timestamp: new Date().toISOString(),
  });
});

// Code snippets
router.get('/snippets', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const sampleAmount = parseFloat(req.query.sample_amount as string) || 100;
  const snippets = snippetService.getAllSnippets(req.merchant!, sampleAmount);

  res.json({
    success: true,
    data: snippets,
    timestamp: new Date().toISOString(),
  });
});

router.get('/snippets/checkout', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const theme = (req.query.theme as 'light' | 'dark') || 'light';
  const snippet = snippetService.generateCheckoutSnippet(req.merchant!, { theme });

  res.json({
    success: true,
    data: { html: snippet },
    timestamp: new Date().toISOString(),
  });
});

router.get('/snippets/receipt', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const amount = parseFloat(req.query.amount as string) || 100;
  const snippet = snippetService.generateReceiptSnippet(req.merchant!, amount);

  res.json({
    success: true,
    data: { html: snippet },
    timestamp: new Date().toISOString(),
  });
});

router.get('/snippets/signage/:type', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const type = req.params.type as 'entry' | 'pos';
  if (!['entry', 'pos'].includes(type)) {
    return res.status(400).json({
      success: false,
      error: 'Invalid signage type. Use "entry" or "pos"',
      timestamp: new Date().toISOString(),
    });
  }

  const snippet = snippetService.generateSignageHTML(req.merchant!, type);

  res.json({
    success: true,
    data: { html: snippet },
    timestamp: new Date().toISOString(),
  });
});

router.get('/snippets/invoice', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const amount = parseFloat(req.query.amount as string) || 100;
  const snippet = snippetService.generateInvoiceSnippet(req.merchant!, amount);

  res.json({
    success: true,
    data: { html: snippet },
    timestamp: new Date().toISOString(),
  });
});

router.get('/snippets/widget', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const snippet = snippetService.generateJavaScriptWidget(req.merchant!);

  res.json({
    success: true,
    data: { javascript: snippet },
    timestamp: new Date().toISOString(),
  });
});

router.get('/snippets/printable-sign', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const html = snippetService.generatePrintableSignage(req.merchant!);

  // Return as HTML page for printing
  res.setHeader('Content-Type', 'text/html');
  res.send(html);
});

// Process transaction (for API integration)
router.post('/process-transaction', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { amount, card_brand, card_type, is_ecommerce } = req.body;

    if (!amount || !card_brand || !card_type) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: amount, card_brand, card_type',
        timestamp: new Date().toISOString(),
      });
    }

    const merchant = req.merchant!;

    // Calculate surcharge
    const result = surchargeEngine.calculateSurcharge({
      merchant: {
        merchant_id: merchant.id,
        name: merchant.business_name,
        country: merchant.country as 'US' | 'CA',
        jurisdiction: merchant.jurisdiction,
        mdr_pct: merchant.mdr_pct,
        accepted_brands: merchant.accepted_brands as any[],
        surcharge_enabled: merchant.surcharge_enabled,
        surcharge_pct: merchant.surcharge_pct || undefined,
        amex_override: merchant.amex_override,
        discover_override: merchant.discover_override,
      },
      transaction: {
        amount,
        card_brand,
        card_type,
        is_ecommerce: is_ecommerce || false,
      },
    });

    // Record transaction
    const transaction = transactionService.recordTransaction({
      merchant_id: merchant.id,
      base_amount: result.base_amount,
      surcharge_amount: result.surcharge_amount,
      total_amount: result.total_amount,
      surcharge_pct: result.surcharge_pct,
      card_brand,
      card_type,
      is_ecommerce: is_ecommerce || false,
      was_allowed: result.allowed,
      block_reason: result.validation.reason,
    });

    res.json({
      success: true,
      data: {
        transaction_id: transaction.id,
        ...result,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error instanceof Error ? error.message : 'Transaction processing failed',
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
