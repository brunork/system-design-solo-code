// src/modules/billing/internal/sync.ts
// Processes a stored billing event by re-reading the subscription from the
// provider, so event order doesn't matter: the latest state always wins.
import { pool } from "../../../platform/db.js";

export interface ProviderSubscription {
  id: string; customerId: string; organizationId: string;
  plan: "free" | "pro" | "team"; status: string; currentPeriodEnd: Date;
}

export async function syncSubscription(
  fetchSubscription: (id: string) => Promise<ProviderSubscription>, subscriptionId: string,
): Promise<void> {
  const s = await fetchSubscription(subscriptionId); // current truth from the provider
  await pool.query(
    `INSERT INTO subscriptions (organization_id, provider_customer_id, provider_subscription_id,
                                plan, status, current_period_end, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, now())
     ON CONFLICT (organization_id) DO UPDATE
       SET provider_customer_id = EXCLUDED.provider_customer_id,
           provider_subscription_id = EXCLUDED.provider_subscription_id,
           plan = EXCLUDED.plan, status = EXCLUDED.status,
           current_period_end = EXCLUDED.current_period_end, updated_at = now()`,
    [s.organizationId, s.customerId, s.id, s.plan, s.status, s.currentPeriodEnd]);
}
