import type {
    KavappPrimeCostCategory,
    KavappPrimeCostItem,
} from "../../../../integrations/kavapp/types/prime-cost/kavapp-prime-cost-item";

export interface KavappPrimeCostDeltaItem extends KavappPrimeCostItem {
    costDelta: number | null;
    costDeltaPercent: number | null;
    marginDelta: number | null;
}

export type KavappPrimeCostDeltaResponse = Record<KavappPrimeCostCategory, KavappPrimeCostDeltaItem[]>;
