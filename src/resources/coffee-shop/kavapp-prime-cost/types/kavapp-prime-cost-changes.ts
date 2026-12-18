import type { KavappPrimeCostDeltaItem } from "./kavapp-prime-cost-item";

export interface KavappPrimeCostChanges {
    increased: KavappPrimeCostDeltaItem[];
    decreased: KavappPrimeCostDeltaItem[];
    marginOnly: KavappPrimeCostDeltaItem[];
    unchangedCount: number;
}
