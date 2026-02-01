import {
  SurchargePolicy,
  NetworkPolicy,
  JurisdictionPolicy,
  CardBrand,
  Region,
} from '../types';
import policy from '../data/policy.json';

class PolicyService {
  private policy: SurchargePolicy;

  constructor() {
    this.policy = policy as SurchargePolicy;
  }

  getPolicyVersion(): string {
    return this.policy.policy_version;
  }

  getNetworkPolicy(brand: CardBrand, region: Region): NetworkPolicy | undefined {
    return this.policy.networks.find(
      (n) => n.brand === brand && n.region === region
    );
  }

  getNetworkPolicies(region: Region): NetworkPolicy[] {
    return this.policy.networks.filter((n) => n.region === region);
  }

  getAllNetworkPolicies(): NetworkPolicy[] {
    return this.policy.networks;
  }

  getJurisdiction(country: Region, jurisdiction: string): JurisdictionPolicy | undefined {
    return this.policy.jurisdictions.find(
      (j) => j.country === country &&
             j.jurisdiction.toLowerCase() === jurisdiction.toLowerCase()
    );
  }

  getJurisdictionsByCountry(country: Region): JurisdictionPolicy[] {
    return this.policy.jurisdictions.filter((j) => j.country === country);
  }

  getAllJurisdictions(): JurisdictionPolicy[] {
    return this.policy.jurisdictions;
  }

  getProhibitedJurisdictions(country?: Region): JurisdictionPolicy[] {
    const jurisdictions = country
      ? this.getJurisdictionsByCountry(country)
      : this.policy.jurisdictions;
    return jurisdictions.filter((j) => j.status === 'PROHIBITED');
  }

  getHighRiskNetworks(region: Region): NetworkPolicy[] {
    return this.policy.networks.filter(
      (n) => n.region === region && n.risk_level === 'HIGH'
    );
  }
}

export const policyService = new PolicyService();
export default PolicyService;
