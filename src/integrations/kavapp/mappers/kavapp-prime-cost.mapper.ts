import { toNumber } from "../../../common/utils/number";
import { isEmptyCategoryPlaceholderItem } from "../guards/kavapp-response.guards";
import type {
    KavappPrimeCostItem,
    KavappPrimeCostRawItem,
    KavappPrimeCostRawResponse,
    KavappPrimeCostResponse,
} from "../types/prime-cost/kavapp-prime-cost-item";

export class KavappPrimeCostMapper {
    static map(response: KavappPrimeCostRawResponse): KavappPrimeCostResponse {
        return {
            drinks: this.mapCategory(response.drinks),
            produces: this.mapCategory(response.produces),
            product: this.mapCategory(response.product),
            kitchen: this.mapCategory(response.kitchen),
        };
    }

    private static mapCategory(items?: KavappPrimeCostRawItem[]): KavappPrimeCostItem[] {
        return (items ?? []).flatMap((item): KavappPrimeCostItem[] => {
            if (isEmptyCategoryPlaceholderItem(item)) return [];
            if (!item?.name) return [];

            return [
                {
                    id: String(item.id ?? ""),
                    article: item.article ?? "",
                    manufacturer: item.manufacturer ?? "",
                    name: item.name,
                    price: toNumber(item.price) ?? 0,
                    cost: toNumber(item.cost) ?? 0,
                    diff: toNumber(item.diff) ?? 0,
                    profitPercent: toNumber(item.profitPercent) ?? 0,
                    profit: toNumber(item.profit) ?? 0,
                },
            ];
        });
    }
}
