import type { KavappInventoryItem } from "../../../../integrations/kavapp/types/inventory/kavapp-inventory-item";
import type { KavappUsageSummaryItem } from "../../../../integrations/kavapp/types/inventory/kavapp-used-ingredient";

export interface KavappInventoryRow extends KavappInventoryItem {
    usage: KavappUsageSummaryItem | null;
    daysLeft: number | null;
    pack?: number;
    packPrice?: number;
    groupName?: string;
}

export interface KavappInventoryView {
    cup: KavappInventoryRow[];
    ingredient: KavappInventoryRow[];
    product: KavappInventoryRow[];
    kitchen: KavappInventoryRow[];
    syncedAt: string | null;
}

export interface KavappInventorySnapshotData {
    cup?: KavappInventoryItem[];
    ingredient?: KavappInventoryItem[];
    product?: KavappInventoryItem[];
    kitchen?: KavappInventoryItem[];
    usage?: KavappUsageSummaryItem[];
    prices?: Record<
        string,
        { itemid?: string; name?: string; pack?: number; packPrice?: number; groupName?: string }[]
    > | null;
    inventorySyncedAt?: Date | string | null;
}
