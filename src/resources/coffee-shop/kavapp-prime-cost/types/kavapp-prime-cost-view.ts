import type { KavappPrimeCostDeltaItem } from "./kavapp-prime-cost-item";

export interface KavappPrimeCostView {
    drinks: KavappPrimeCostDeltaItem[];
    produces: KavappPrimeCostDeltaItem[];
    product: KavappPrimeCostDeltaItem[];
    kitchen: KavappPrimeCostDeltaItem[];
    syncedAt: string | null;
    previousSyncedAt: string | null;
}
