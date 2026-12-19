import type {
    KavappPriceItem,
    KavappPriceResponse,
} from "../../src/integrations/kavapp/types/inventory/kavapp-price-item";

export function createPriceItem(overrides: Partial<KavappPriceItem> = {}): KavappPriceItem {
    return {
        itemid: "price-item-1",
        type: "2",
        name: "Чай",
        pack: 100,
        packPrice: 62.37,
        units: "2",
        unitsName: "g",
        ...overrides,
    };
}

export function createPriceResponse(overrides: Partial<KavappPriceResponse> = {}): KavappPriceResponse {
    return {
        cup: [],
        ingredient: [],
        product: [],
        kitchen: [],
        ...overrides,
    };
}
