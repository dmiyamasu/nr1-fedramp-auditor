/**
 * entitlementService.js
 *
 * Reads the authoritative FedRAMP flag for an account from the New Relic
 * entitlement system via NerdGraph (customer session, read-only). Verified
 * against the "Consuming Entitlements" single-account query:
 *
 *   currentUser.account(id).provisioning.currentEntitlementSet
 *     .entitlementsList.entitlementResults[].name
 *
 * The presence of an entitlement named `fedramp` means the account is
 * provisioned (enabled) for FedRAMP. `fedramp_capable` means eligible but not
 * necessarily enabled. This is the strongest "is this a FedRAMP account?"
 * signal available to a customer — stronger than the ApplicationAgentContext
 * data heuristic.
 */

import { NerdGraphQuery } from 'nr1';

export const FEDRAMP_ENTITLEMENT = 'fedramp';
export const FEDRAMP_CAPABLE_ENTITLEMENT = 'fedramp_capable';

export const ENTITLEMENTS_QUERY = `
  query FedrampEntitlement($accountId: Int!) {
    currentUser {
      account(id: $accountId) {
        provisioning {
          currentEntitlementSet {
            entitlementsList {
              entitlementResults { name }
            }
          }
        }
      }
    }
  }
`;

/**
 * @param {object} args
 * @param {number} args.accountId
 * @returns {Promise<{accountId:number, fedramp:boolean, fedrampCapable:boolean, names:string[]}>}
 */
export async function fetchAccountEntitlements({ accountId }) {
  const result = await NerdGraphQuery.query({
    query: ENTITLEMENTS_QUERY,
    variables: { accountId: Number(accountId) },
  });
  if (result && result.errors && result.errors.length) {
    throw new Error(result.errors.map((e) => e.message).join('; '));
  }
  const list =
    result?.data?.currentUser?.account?.provisioning?.currentEntitlementSet?.entitlementsList
      ?.entitlementResults || [];
  const names = list.map((e) => e && e.name).filter(Boolean);
  return {
    accountId: Number(accountId),
    fedramp: names.includes(FEDRAMP_ENTITLEMENT),
    fedrampCapable: names.includes(FEDRAMP_CAPABLE_ENTITLEMENT),
    names,
  };
}

/**
 * Aggregate the FedRAMP entitlement across the selected accounts. Per-account
 * failures are captured (not thrown) so one inaccessible account can't break
 * the readiness check.
 *
 * @param {object} args
 * @param {number[]} args.accountIds
 * @returns {Promise<{perAccount:Array, entitled:number[], capableOnly:number[], notEntitled:number[], checked:number}>}
 */
export async function auditEntitlements({ accountIds = [] } = {}) {
  const perAccount = [];
  for (const id of accountIds.map(Number).filter(Boolean)) {
    try {
      // eslint-disable-next-line no-await-in-loop
      perAccount.push(await fetchAccountEntitlements({ accountId: id }));
    } catch (e) {
      perAccount.push({ accountId: Number(id), fedramp: false, fedrampCapable: false, names: [], error: e.message });
    }
  }
  return {
    perAccount,
    entitled: perAccount.filter((a) => a.fedramp).map((a) => a.accountId),
    capableOnly: perAccount.filter((a) => !a.fedramp && a.fedrampCapable).map((a) => a.accountId),
    notEntitled: perAccount.filter((a) => !a.fedramp && !a.fedrampCapable).map((a) => a.accountId),
    checked: perAccount.length,
  };
}

export default { ENTITLEMENTS_QUERY, fetchAccountEntitlements, auditEntitlements };
