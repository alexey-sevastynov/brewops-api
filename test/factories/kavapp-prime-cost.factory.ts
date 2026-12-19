import { Types } from "mongoose";
import type {
    KavappPrimeCostItem,
    KavappPrimeCostResponse,
} from "../../src/integrations/kavapp/types/prime-cost/kavapp-prime-cost-item";
import { KavappPrimeCostSnapshot } from "../../src/resources/coffee-shop/kavapp-prime-cost/kavapp-prime-cost-schema";
import type { KavappPrimeCostDeltaItem } from "../../src/resources/coffee-shop/kavapp-prime-cost/types/kavapp-prime-cost-item";

export function createPrimeCostItem(overrides: Partial<KavappPrimeCostItem> = {}): KavappPrimeCostItem {
    return {
        id: "item-1",
        article: "article-1",
        manufacturer: "manufacturer-1",
        name: "Чай",
        price: 10,
        cost: 5.57,
        diff: 0,
        profitPercent: 44.3,
        profit: 4.43,
        ...overrides,
    };
}

export function createPrimeCostDeltaItem(
    overrides: Partial<KavappPrimeCostDeltaItem> = {},
): KavappPrimeCostDeltaItem {
    return {
        ...createPrimeCostItem(),
        costDelta: null,
        costDeltaPercent: null,
        marginDelta: null,
        ...overrides,
    };
}

export function createPrimeCostResponse(
    overrides: Partial<KavappPrimeCostResponse> = {},
): KavappPrimeCostResponse {
    return {
        drinks: [],
        produces: [],
        product: [],
        kitchen: [],
        ...overrides,
    };
}

export function createPrimeCostSnapshot(
    overrides: Partial<KavappPrimeCostSnapshot> = {},
): KavappPrimeCostSnapshot {
    return Object.assign(new KavappPrimeCostSnapshot(), {
        coffeeShopId: new Types.ObjectId(),
        syncDate: new Date(2026, 11, 18, 19, 30),
        previousSyncDate: new Date(2026, 11, 17, 20, 6),
        drinks: [],
        produces: [],
        product: [],
        kitchen: [],
        ...overrides,
    });
}
