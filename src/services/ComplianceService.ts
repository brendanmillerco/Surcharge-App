import { v4 as uuidv4 } from 'uuid';
import db from '../database/schema';
import { Merchant } from './MerchantService';
import { jurisdictionService } from './JurisdictionService';
import { networkService } from './NetworkService';
import { policyService } from './PolicyService';

export interface ComplianceEvent {
  id: string;
  merchant_id: string;
  event_type: string;
  event_date: string;
  details: string;
  resolved: boolean;
  resolved_at: string | null;
}

export interface ComplianceStatus {
  overall_compliant: boolean;
  jurisdiction_status: {
    compliant: boolean;
    jurisdiction: string;
    status: string;
    notes: string[];
  };
  surcharge_cap_status: {
    compliant: boolean;
    current_rate: number;
    max_allowed: number;
    notes: string[];
  };
  disclosure_status: {
    requirements: string[];
    prohibited_labels: string[];
  };
  network_status: {
    [brand: string]: {
      allowed: boolean;
      risk_level: string;
      notes: string[];
    };
  };
  open_issues: ComplianceEvent[];
  recommendations: string[];
}

class ComplianceService {
  checkCompliance(merchant: Merchant): ComplianceStatus {
    const recommendations: string[] = [];
    let overall_compliant = true;

    // Check jurisdiction
    const jurisdictionValidation = jurisdictionService.validateJurisdiction(
      merchant.country as 'US' | 'CA',
      merchant.jurisdiction
    );

    if (!jurisdictionValidation.allowed) {
      overall_compliant = false;
      this.logEvent(merchant.id, 'JURISDICTION_PROHIBITED', `Surcharging not allowed in ${merchant.jurisdiction}`);
    }

    const jurisdiction_status = {
      compliant: jurisdictionValidation.allowed,
      jurisdiction: merchant.jurisdiction,
      status: jurisdictionValidation.allowed ? 'ALLOWED' : 'PROHIBITED',
      notes: [...jurisdictionValidation.notes, ...jurisdictionValidation.warnings],
    };

    // Check surcharge cap
    const stateCap = jurisdictionService.getEffectiveStateCap(merchant.country as 'US' | 'CA', merchant.jurisdiction);
    let maxAllowed = merchant.mdr_pct;

    for (const brand of merchant.accepted_brands) {
      const networkCap = networkService.getEffectiveCap(
        brand as any,
        merchant.country as 'US' | 'CA',
        merchant.mdr_pct,
        stateCap
      );
      maxAllowed = Math.min(maxAllowed, networkCap);
    }

    const currentRate = merchant.surcharge_pct || 0;
    const surchargeCompliant = currentRate <= maxAllowed;

    if (!surchargeCompliant && merchant.surcharge_enabled) {
      overall_compliant = false;
      this.logEvent(merchant.id, 'SURCHARGE_EXCEEDS_CAP', `Surcharge ${currentRate}% exceeds maximum ${maxAllowed}%`);
      recommendations.push(`Reduce surcharge rate from ${currentRate}% to ${maxAllowed}% or lower`);
    }

    const surcharge_cap_status = {
      compliant: surchargeCompliant,
      current_rate: currentRate,
      max_allowed: maxAllowed,
      notes: stateCap ? [`State cap of ${stateCap}% applies`] : [],
    };

    // Check network status
    const network_status: { [brand: string]: { allowed: boolean; risk_level: string; notes: string[] } } = {};

    for (const brand of merchant.accepted_brands) {
      const hasOverride = (brand === 'AMEX' && merchant.amex_override) || (brand === 'DISCOVER' && merchant.discover_override);
      const networkValidation = networkService.validateNetwork(brand as any, merchant.country as 'US' | 'CA', hasOverride);
      const riskLevel = networkService.getRiskLevel(brand as any, merchant.country as 'US' | 'CA');

      network_status[brand] = {
        allowed: networkValidation.allowed,
        risk_level: riskLevel,
        notes: [...networkValidation.notes, ...networkValidation.warnings],
      };

      if (!networkValidation.allowed && merchant.surcharge_enabled) {
        overall_compliant = false;
        recommendations.push(`Enable ${brand} override or remove ${brand} from surcharging`);
      }

      if (riskLevel === 'HIGH') {
        recommendations.push(`Review ${brand} parity requirements carefully`);
      }
    }

    // Get disclosure requirements
    const disclosure_status = {
      requirements: [] as string[],
      prohibited_labels: [] as string[],
    };

    if (merchant.accepted_brands.length > 0) {
      const brand = merchant.accepted_brands[0] as any;
      const disclosures = networkService.getDisclosureRequirements(brand, merchant.country as 'US' | 'CA');

      if (disclosures) {
        if (disclosures.entry) disclosure_status.requirements.push('Entry/door signage required');
        if (disclosures.pos) disclosure_status.requirements.push('Point-of-sale signage required');
        if (disclosures.ecom_first_page) disclosure_status.requirements.push('E-commerce homepage disclosure required');
        if (disclosures.receipt) disclosure_status.requirements.push('Receipt line item required');
      }

      disclosure_status.prohibited_labels = networkService.getProhibitedLabels(brand, merchant.country as 'US' | 'CA');
    }

    // Enhanced disclosure requirements
    if (jurisdictionService.requiresEnhancedDisclosure(merchant.country as 'US' | 'CA', merchant.jurisdiction)) {
      disclosure_status.requirements.push(`Enhanced disclosure required in ${merchant.jurisdiction}`);
    }

    if (jurisdictionService.requiresTotalInclusivePricing(merchant.country as 'US' | 'CA', merchant.jurisdiction)) {
      disclosure_status.requirements.push('Total-inclusive pricing required (show final price including surcharge)');
    }

    // Get open issues
    const open_issues = this.getOpenIssues(merchant.id);

    return {
      overall_compliant,
      jurisdiction_status,
      surcharge_cap_status,
      disclosure_status,
      network_status,
      open_issues,
      recommendations,
    };
  }

  logEvent(merchantId: string, eventType: string, details: string): ComplianceEvent {
    const id = uuidv4();

    // Check if similar unresolved event exists
    const existing = db.prepare(`
      SELECT id FROM compliance_events
      WHERE merchant_id = ? AND event_type = ? AND resolved = 0
    `).get(merchantId, eventType);

    if (existing) {
      return this.getEvent((existing as any).id)!;
    }

    db.prepare(`
      INSERT INTO compliance_events (id, merchant_id, event_type, details)
      VALUES (?, ?, ?, ?)
    `).run(id, merchantId, eventType, details);

    return this.getEvent(id)!;
  }

  getEvent(id: string): ComplianceEvent | null {
    const row = db.prepare('SELECT * FROM compliance_events WHERE id = ?').get(id) as any;
    return row ? this.rowToEvent(row) : null;
  }

  getOpenIssues(merchantId: string): ComplianceEvent[] {
    const rows = db.prepare(`
      SELECT * FROM compliance_events
      WHERE merchant_id = ? AND resolved = 0
      ORDER BY event_date DESC
    `).all(merchantId) as any[];

    return rows.map(this.rowToEvent);
  }

  getAllEvents(merchantId: string, limit = 50): ComplianceEvent[] {
    const rows = db.prepare(`
      SELECT * FROM compliance_events
      WHERE merchant_id = ?
      ORDER BY event_date DESC
      LIMIT ?
    `).all(merchantId, limit) as any[];

    return rows.map(this.rowToEvent);
  }

  resolveEvent(id: string): ComplianceEvent | null {
    db.prepare(`
      UPDATE compliance_events
      SET resolved = 1, resolved_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(id);

    return this.getEvent(id);
  }

  private rowToEvent(row: any): ComplianceEvent {
    return {
      id: row.id,
      merchant_id: row.merchant_id,
      event_type: row.event_type,
      event_date: row.event_date,
      details: row.details,
      resolved: Boolean(row.resolved),
      resolved_at: row.resolved_at,
    };
  }
}

export const complianceService = new ComplianceService();
export default ComplianceService;
