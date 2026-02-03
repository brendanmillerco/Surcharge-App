import { v4 as uuidv4 } from 'uuid';
import db from '../database/schema';

export interface Transaction {
  id: string;
  merchant_id: string;
  transaction_date: string;
  base_amount: number;
  surcharge_amount: number;
  total_amount: number;
  surcharge_pct: number;
  card_brand: string;
  card_type: string;
  is_ecommerce: boolean;
  was_allowed: boolean;
  block_reason?: string;
}

export interface TransactionInput {
  merchant_id: string;
  base_amount: number;
  surcharge_amount: number;
  total_amount: number;
  surcharge_pct: number;
  card_brand: string;
  card_type: string;
  is_ecommerce: boolean;
  was_allowed: boolean;
  block_reason?: string;
}

export interface ReportSummary {
  period: string;
  total_transactions: number;
  total_base_amount: number;
  total_surcharge_amount: number;
  total_amount: number;
  average_surcharge_pct: number;
  blocked_transactions: number;
  by_card_brand: { [brand: string]: { count: number; surcharge: number } };
}

export interface DashboardStats {
  today: ReportSummary;
  this_month: ReportSummary;
  all_time: ReportSummary;
  recent_transactions: Transaction[];
  savings_vs_absorbing: number;
}

class TransactionService {
  recordTransaction(input: TransactionInput): Transaction {
    const id = uuidv4();

    db.prepare(`
      INSERT INTO transactions (id, merchant_id, base_amount, surcharge_amount, total_amount, surcharge_pct, card_brand, card_type, is_ecommerce, was_allowed, block_reason)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.merchant_id,
      input.base_amount,
      input.surcharge_amount,
      input.total_amount,
      input.surcharge_pct,
      input.card_brand,
      input.card_type,
      input.is_ecommerce ? 1 : 0,
      input.was_allowed ? 1 : 0,
      input.block_reason || null
    );

    return this.getTransaction(id)!;
  }

  getTransaction(id: string): Transaction | null {
    const row = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id) as any;
    return row ? this.rowToTransaction(row) : null;
  }

  getMerchantTransactions(merchantId: string, limit = 100, offset = 0): Transaction[] {
    const rows = db.prepare(`
      SELECT * FROM transactions
      WHERE merchant_id = ?
      ORDER BY transaction_date DESC
      LIMIT ? OFFSET ?
    `).all(merchantId, limit, offset) as any[];

    return rows.map(this.rowToTransaction);
  }

  getReportSummary(merchantId: string, startDate?: string, endDate?: string): ReportSummary {
    let query = `
      SELECT
        COUNT(*) as total_transactions,
        COALESCE(SUM(base_amount), 0) as total_base_amount,
        COALESCE(SUM(surcharge_amount), 0) as total_surcharge_amount,
        COALESCE(SUM(total_amount), 0) as total_amount,
        COALESCE(AVG(surcharge_pct), 0) as average_surcharge_pct,
        COALESCE(SUM(CASE WHEN was_allowed = 0 THEN 1 ELSE 0 END), 0) as blocked_transactions
      FROM transactions
      WHERE merchant_id = ?
    `;

    const params: any[] = [merchantId];

    if (startDate) {
      query += ' AND transaction_date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      query += ' AND transaction_date <= ?';
      params.push(endDate);
    }

    const summary = db.prepare(query).get(...params) as any;

    // Get breakdown by card brand
    let brandQuery = `
      SELECT
        card_brand,
        COUNT(*) as count,
        COALESCE(SUM(surcharge_amount), 0) as surcharge
      FROM transactions
      WHERE merchant_id = ?
    `;

    if (startDate) brandQuery += ' AND transaction_date >= ?';
    if (endDate) brandQuery += ' AND transaction_date <= ?';
    brandQuery += ' GROUP BY card_brand';

    const brandRows = db.prepare(brandQuery).all(...params) as any[];
    const by_card_brand: { [brand: string]: { count: number; surcharge: number } } = {};

    for (const row of brandRows) {
      by_card_brand[row.card_brand] = {
        count: row.count,
        surcharge: row.surcharge,
      };
    }

    return {
      period: startDate && endDate ? `${startDate} to ${endDate}` : 'All Time',
      total_transactions: summary.total_transactions,
      total_base_amount: summary.total_base_amount,
      total_surcharge_amount: summary.total_surcharge_amount,
      total_amount: summary.total_amount,
      average_surcharge_pct: summary.average_surcharge_pct,
      blocked_transactions: summary.blocked_transactions,
      by_card_brand,
    };
  }

  getDashboardStats(merchantId: string): DashboardStats {
    const today = new Date().toISOString().split('T')[0];
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];

    const todayStats = this.getReportSummary(merchantId, today, today + 'T23:59:59');
    todayStats.period = 'Today';

    const monthStats = this.getReportSummary(merchantId, monthStart);
    monthStats.period = 'This Month';

    const allTimeStats = this.getReportSummary(merchantId);
    allTimeStats.period = 'All Time';

    const recentTransactions = this.getMerchantTransactions(merchantId, 10);

    // Calculate savings (surcharges collected vs what merchant would have absorbed)
    const savings_vs_absorbing = allTimeStats.total_surcharge_amount;

    return {
      today: todayStats,
      this_month: monthStats,
      all_time: allTimeStats,
      recent_transactions: recentTransactions,
      savings_vs_absorbing,
    };
  }

  getMonthlyReport(merchantId: string, year: number): ReportSummary[] {
    const reports: ReportSummary[] = [];

    for (let month = 0; month < 12; month++) {
      const startDate = new Date(year, month, 1).toISOString().split('T')[0];
      const endDate = new Date(year, month + 1, 0).toISOString().split('T')[0];

      const report = this.getReportSummary(merchantId, startDate, endDate + 'T23:59:59');
      report.period = new Date(year, month).toLocaleString('default', { month: 'long', year: 'numeric' });
      reports.push(report);
    }

    return reports;
  }

  private rowToTransaction(row: any): Transaction {
    return {
      id: row.id,
      merchant_id: row.merchant_id,
      transaction_date: row.transaction_date,
      base_amount: row.base_amount,
      surcharge_amount: row.surcharge_amount,
      total_amount: row.total_amount,
      surcharge_pct: row.surcharge_pct,
      card_brand: row.card_brand,
      card_type: row.card_type,
      is_ecommerce: Boolean(row.is_ecommerce),
      was_allowed: Boolean(row.was_allowed),
      block_reason: row.block_reason,
    };
  }
}

export const transactionService = new TransactionService();
export default TransactionService;
