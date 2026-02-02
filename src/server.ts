import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import routes from './routes';
import { policyService } from './services/PolicyService';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files for frontend
const publicPath = path.join(__dirname, '..', 'public');
app.use(express.static(publicPath));

// API Routes
app.use('/api', routes);

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    policy_version: policyService.getPolicyVersion(),
    timestamp: new Date().toISOString(),
  });
});

// API documentation endpoint
app.get('/api', (req: Request, res: Response) => {
  res.json({
    name: 'Surcharge Compliance API',
    version: '1.0.0',
    policy_version: policyService.getPolicyVersion(),
    endpoints: {
      surcharge: {
        'POST /api/surcharge/calculate': 'Calculate surcharge for a transaction',
        'POST /api/surcharge/compliance': 'Check merchant compliance',
        'GET /api/surcharge/max-surcharge': 'Get maximum allowed surcharge',
      },
      jurisdictions: {
        'GET /api/jurisdictions': 'Get all jurisdictions',
        'GET /api/jurisdictions/prohibited': 'Get prohibited jurisdictions',
        'GET /api/jurisdictions/allowed': 'Get allowed jurisdictions',
        'GET /api/jurisdictions/validate': 'Validate a jurisdiction',
        'GET /api/jurisdictions/details': 'Get jurisdiction details',
      },
      networks: {
        'GET /api/networks': 'Get all network policies',
        'GET /api/networks/details': 'Get network policy details',
        'GET /api/networks/validate-card': 'Validate card type for network',
        'GET /api/networks/cap': 'Get network cap',
        'GET /api/networks/high-risk': 'Get high-risk networks',
        'GET /api/networks/prohibited-labels': 'Get prohibited labels',
      },
      disclosures: {
        'GET /api/disclosures/generate': 'Generate disclosures',
        'GET /api/disclosures/signage': 'Get signage text',
        'GET /api/disclosures/validate-label': 'Validate a label',
        'GET /api/disclosures/locations': 'Get required disclosure locations',
        'GET /api/disclosures/receipt-text': 'Generate receipt text',
      },
    },
  });
});

// Error handling middleware
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Error:', err.message);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    timestamp: new Date().toISOString(),
  });
});

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
    timestamp: new Date().toISOString(),
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════════╗
║                    SURCHARGE COMPLIANCE APP                     ║
╠═══════════════════════════════════════════════════════════════╣
║  Server running on http://localhost:${PORT}                       ║
║  Policy version: ${policyService.getPolicyVersion()}                             ║
║                                                                 ║
║  Endpoints:                                                     ║
║  - API Documentation: http://localhost:${PORT}/api                ║
║  - Health Check: http://localhost:${PORT}/health                  ║
║  - Frontend: http://localhost:${PORT}                             ║
╚═══════════════════════════════════════════════════════════════╝
  `);
});

export default app;
