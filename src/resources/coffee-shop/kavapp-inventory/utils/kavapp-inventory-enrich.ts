import { kavappInventoryItemTypes } from "../../../../integrations/kavapp/constants/kavapp-inventory";
import type { KavappInventoryItem } from "../../../../integrations/kavapp/types/inventory/kavapp-inventory-item";
import type { KavappUsageSummaryItem } from "../../../../integrations/kavapp/types/inventory/kavapp-used-ingredient";
import type {
    KavappInventoryRow,
    KavappInventorySnapshotData,
    KavappInventoryView,
} from "../types/kavapp-inventory-view";

type InventoryCategory = (typeof kavappInventoryItemTypes)[number];

interface KavappPriceLookupItem {
    itemid?: string;
    name?: string;
    pack?: number;
    packPrice?: number;
    groupName?: string;
}

const usageWindowDays = 30;

export function normalizeKavappItemName(name: string): string {
    return name.normalize("NFKC").replace(/\s+/g, " ").trim().toLocaleLowerCase("uk-UA");
}

export function stripKavappGroupPrefix(name: string): string {
    const separatorIndex = name.indexOf("/");

    return separatorIndex >= 0 ? name.slice(separatorIndex + 1) : name;
}

export function getUsageItemKey(itemType: string, name: string): string {
    return `${itemType}:${normalizeKavappItemName(name)}`;
}

export function calculateDaysLeft(itemCount: number, total30d: number): number | null {
    if (!Number.isFinite(itemCount) || !Number.isFinite(total30d) || total30d <= 0) return null;

    const perDay = total30d / usageWindowDays;

    if (perDay <= 0) return null;

    return Math.max(0, Math.floor(itemCount / perDay));
}

function buildUsageIndex(usage: KavappUsageSummaryItem[] = []): Map<string, KavappUsageSummaryItem> {
    const usageIndex = new Map<string, KavappUsageSummaryItem>();

    for (const item of usage) {
        usageIndex.set(getUsageItemKey(item.itemType, item.name), item);
    }

    return usageIndex;
}

function buildPriceIndex(prices: KavappInventorySnapshotData["prices"]): Map<string, KavappPriceLookupItem> {
    const priceIndex = new Map<string, KavappPriceLookupItem>();

    if (!prices) return priceIndex;

    for (const category of kavappInventoryItemTypes) {
        for (const priceItem of prices[category] ?? []) {
            if (priceItem?.itemid) priceIndex.set(`${category}:id:${priceItem.itemid}`, priceItem);

            if (priceItem?.name) {
                priceIndex.set(`${category}:name:${normalizeKavappItemName(priceItem.name)}`, priceItem);
            }
        }
    }

    return priceIndex;
}

function findPriceItem(
    item: KavappInventoryItem,
    category: InventoryCategory,
    priceIndex: Map<string, KavappPriceLookupItem>,
): KavappPriceLookupItem | undefined {
    const itemId = item.itemid ?? item.id;

    if (itemId) {
        const priceById = priceIndex.get(`${category}:id:${itemId}`);

        if (priceById) return priceById;
    }

    const itemName = stripKavappGroupPrefix(item.name);

    return priceIndex.get(`${category}:name:${normalizeKavappItemName(itemName)}`);
}

function enrichItem(
    item: KavappInventoryItem,
    category: InventoryCategory,
    usageIndex: Map<string, KavappUsageSummaryItem>,
    priceIndex: Map<string, KavappPriceLookupItem>,
): KavappInventoryRow {
    const itemName = stripKavappGroupPrefix(item.name);
    const usage = usageIndex.get(getUsageItemKey(category, itemName)) ?? null;
    const priceItem = findPriceItem(item, category, priceIndex);

    return {
        ...item,
        usage,
        daysLeft: calculateDaysLeft(Number(item.itemcount) || 0, usage?.total30d ?? 0),
        pack: priceItem?.pack,
        packPrice: priceItem?.packPrice,
        groupName: priceItem?.groupName,
    };
}

export function enrichKavappSnapshot(snapshot: KavappInventorySnapshotData | null): KavappInventoryView {
    const syncedAt = snapshot?.inventorySyncedAt ? new Date(snapshot.inventorySyncedAt).toISOString() : null;

    if (!snapshot) {
        return { cup: [], ingredient: [], product: [], kitchen: [], syncedAt: null };
    }

    const usageIndex = buildUsageIndex(snapshot.usage);
    const priceIndex = buildPriceIndex(snapshot.prices);

    return {
        cup: (snapshot.cup ?? []).map((item) => enrichItem(item, "cup", usageIndex, priceIndex)),
        ingredient: (snapshot.ingredient ?? []).map((item) =>
            enrichItem(item, "ingredient", usageIndex, priceIndex),
        ),
        product: (snapshot.product ?? []).map((item) => enrichItem(item, "product", usageIndex, priceIndex)),
        kitchen: (snapshot.kitchen ?? []).map((item) => enrichItem(item, "kitchen", usageIndex, priceIndex)),
        syncedAt,
    };
}
