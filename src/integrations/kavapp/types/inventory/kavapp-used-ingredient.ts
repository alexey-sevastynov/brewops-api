import type { KavappInventoryItemType } from "./kavapp-inventory-item";

export interface KavappUsedIngredientRawItem {
    itemType: string;
    article: string;
    manufacturer: string;
    name: string;
    value: string | number;
    totalPrice: string | number;
    units: string;
    unitsName: string;
}

export interface KavappUsedIngredientItem {
    itemType: KavappInventoryItemType;
    rawItemType: string;
    article: string;
    manufacturer: string;
    name: string;
    value: number;
    totalPrice: number;
    units: string;
    unitsName: string;
}

export interface KavappUsageSummaryItem {
    itemType: KavappInventoryItemType;
    name: string;
    units: string;
    unitsName: string;
    total30d: number;
    perDay: number;
    perWeek: number;
    presets: {
        days7: number;
        days14: number;
        days30: number;
    };
}
