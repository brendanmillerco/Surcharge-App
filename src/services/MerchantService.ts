import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../database/schema';

const JWT_SECRET = process.env.JWT_SECRET || 'surcharge-app-secret-key-change-in-production';
const JWT_EXPIRES_IN = '7d';

export interface Merchant {
  id: string;
  email: string;
  business_name: string;
  country: string;
  jurisdiction: string;
  mdr_pct: number;
  surcharge_pct: number | null;
  surcharge_enabled: boolean;
  accepted_brands: string[];
  amex_override: boolean;
  discover_override: boolean;
  api_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface MerchantRegistration {
  email: string;
  password: string;
  business_name: string;
  country: string;
  jurisdiction: string;
  mdr_pct: number;
  surcharge_pct?: number;
  accepted_brands?: string[];
}

class MerchantService {
  async register(data: MerchantRegistration): Promise<{ merchant: Merchant; token: string }> {
    const existingMerchant = db.prepare('SELECT id FROM merchants WHERE email = ?').get(data.email);
    if (existingMerchant) {
      throw new Error('Email already registered');
    }

    const id = uuidv4();
    const password_hash = await bcrypt.hash(data.password, 10);
    const api_key = `sk_${uuidv4().replace(/-/g, '')}`;
    const accepted_brands = JSON.stringify(data.accepted_brands || ['VISA', 'MASTERCARD']);

    db.prepare(`
      INSERT INTO merchants (id, email, password_hash, business_name, country, jurisdiction, mdr_pct, surcharge_pct, accepted_brands, api_key)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, data.email, password_hash, data.business_name, data.country, data.jurisdiction, data.mdr_pct, data.surcharge_pct || null, accepted_brands, api_key);

    const merchant = this.getMerchantById(id)!;
    const token = this.generateToken(merchant);

    return { merchant, token };
  }

  async login(email: string, password: string): Promise<{ merchant: Merchant; token: string }> {
    const row = db.prepare('SELECT * FROM merchants WHERE email = ?').get(email) as any;
    if (!row) {
      throw new Error('Invalid email or password');
    }

    const validPassword = await bcrypt.compare(password, row.password_hash);
    if (!validPassword) {
      throw new Error('Invalid email or password');
    }

    const merchant = this.rowToMerchant(row);
    const token = this.generateToken(merchant);

    return { merchant, token };
  }

  getMerchantById(id: string): Merchant | null {
    const row = db.prepare('SELECT * FROM merchants WHERE id = ?').get(id) as any;
    return row ? this.rowToMerchant(row) : null;
  }

  getMerchantByApiKey(apiKey: string): Merchant | null {
    const row = db.prepare('SELECT * FROM merchants WHERE api_key = ?').get(apiKey) as any;
    return row ? this.rowToMerchant(row) : null;
  }

  updateMerchant(id: string, updates: Partial<Merchant>): Merchant | null {
    const allowedFields = ['business_name', 'country', 'jurisdiction', 'mdr_pct', 'surcharge_pct', 'surcharge_enabled', 'accepted_brands', 'amex_override', 'discover_override'];
    const sets: string[] = [];
    const values: any[] = [];

    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key)) {
        sets.push(`${key} = ?`);
        if (key === 'accepted_brands') {
          values.push(JSON.stringify(value));
        } else if (typeof value === 'boolean') {
          values.push(value ? 1 : 0);
        } else {
          values.push(value);
        }
      }
    }

    if (sets.length === 0) return this.getMerchantById(id);

    sets.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    db.prepare(`UPDATE merchants SET ${sets.join(', ')} WHERE id = ?`).run(...values);
    return this.getMerchantById(id);
  }

  regenerateApiKey(id: string): string {
    const api_key = `sk_${uuidv4().replace(/-/g, '')}`;
    db.prepare('UPDATE merchants SET api_key = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(api_key, id);
    return api_key;
  }

  verifyToken(token: string): Merchant | null {
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { id: string };
      return this.getMerchantById(decoded.id);
    } catch {
      return null;
    }
  }

  private generateToken(merchant: Merchant): string {
    return jwt.sign({ id: merchant.id, email: merchant.email }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
  }

  private rowToMerchant(row: any): Merchant {
    return {
      id: row.id,
      email: row.email,
      business_name: row.business_name,
      country: row.country,
      jurisdiction: row.jurisdiction,
      mdr_pct: row.mdr_pct,
      surcharge_pct: row.surcharge_pct,
      surcharge_enabled: Boolean(row.surcharge_enabled),
      accepted_brands: JSON.parse(row.accepted_brands),
      amex_override: Boolean(row.amex_override),
      discover_override: Boolean(row.discover_override),
      api_key: row.api_key,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }
}

export const merchantService = new MerchantService();
export default MerchantService;
