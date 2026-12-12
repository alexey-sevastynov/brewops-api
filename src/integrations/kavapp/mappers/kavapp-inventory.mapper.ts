import { toNumber } from "../../../common/utils/number";
import { kavappUsedIngredientItemTypeMap } from "../constants/kavapp-inventory";
import { type KavappInventoryItem } from "../types/inventory/kavapp-inventory-item";
import type { KavappInventoryResponse } from "../types/inventory/kavapp-inventory-response";
import type {
    KavappUsedIngredientItem,
    KavappUsedIngredientRawItem,
} from "../types/inventory/kavapp-used-ingredient";

export class KavappInventoryMapper {
    static mapItem<T extends KavappInventoryItem>(item: T): T {
        return {
            ...item,
            itemPrice: toNumber(item.itemPrice),
            itemsCost: toNumber(item.itemsCost),
            salePrice: toNumber(item.salePrice),
            saleCost: toNumber(item.saleCost),
        };
    }

    static map(response: KavappInventoryResponse): KavappInventoryResponse {
        return {
            cup: (response.cup ?? []).map((item) => this.mapItem(item)),
            ingredient: (response.ingredient ?? []).map((item) => this.mapItem(item)),
            product: (response.product ?? []).map((item) => this.mapItem(item)),
            kitchen: (response.kitchen ?? []).map((item) => this.mapItem(item)),
        };
    }

    static mapUsedIngredients(items: KavappUsedIngredientRawItem[]): KavappUsedIngredientItem[] {
        return items.flatMap((item): KavappUsedIngredientItem[] => {
            const itemType = kavappUsedIngredientItemTypeMap[String(item.itemType)];
            if (!itemType || !item.name) return [];

            return [
                {
                    itemType,
                    rawItemType: String(item.itemType),
                    article: item.article ?? "",
                    manufacturer: item.manufacturer ?? "",
                    name: item.name,
                    value: toNumber(item.value) ?? 0,
                    totalPrice: toNumber(item.totalPrice) ?? 0,
                    units: String(item.units ?? ""),
                    unitsName: String(item.unitsName ?? ""),
                },
            ];
        });
    }
}
