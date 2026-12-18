import { roundToPrecision } from "../../../../common/utils/number";
import type {
    KavappPrimeCostItem,
    KavappPrimeCostResponse,
} from "../../../../integrations/kavapp/types/prime-cost/kavapp-prime-cost-item";
import type { KavappPrimeCostDeltaItem, KavappPrimeCostDeltaResponse } from "../types/kavapp-prime-cost-item";

export function buildKavappPrimeCostDeltas(
    current: KavappPrimeCostResponse,
    previous: KavappPrimeCostResponse | null,
): KavappPrimeCostDeltaResponse {
    return {
        drinks: buildCategoryDeltas(current.drinks, previous?.drinks),
        produces: buildCategoryDeltas(current.produces, previous?.produces),
        product: buildCategoryDeltas(current.product, previous?.product),
        kitchen: buildCategoryDeltas(current.kitchen, previous?.kitchen),
    };
}

function buildCategoryDeltas(
    currentItems: KavappPrimeCostItem[],
    previousItems: KavappPrimeCostItem[] = [],
): KavappPrimeCostDeltaItem[] {
    const previousItemsByKey = new Map(
        previousItems.map((previousItem) => [getPrimeCostItemKey(previousItem), previousItem]),
    );

    return currentItems.map((currentItem) =>
        buildItemDelta(currentItem, previousItemsByKey.get(getPrimeCostItemKey(currentItem))),
    );
}

function buildItemDelta(
    currentItem: KavappPrimeCostItem,
    previousItem?: KavappPrimeCostItem,
): KavappPrimeCostDeltaItem {
    if (!previousItem) {
        return {
            ...currentItem,
            costDelta: null,
            costDeltaPercent: null,
            marginDelta: null,
        };
    }

    const costDelta = roundToPrecision(currentItem.cost - previousItem.cost);
    const costDeltaPercent =
        previousItem.cost > 0 ? roundToPrecision((costDelta / previousItem.cost) * 100) : null;

    return {
        ...currentItem,
        costDelta,
        costDeltaPercent,
        marginDelta: roundToPrecision(currentItem.profitPercent - previousItem.profitPercent),
    };
}

function getPrimeCostItemKey(item: KavappPrimeCostItem) {
    return item.id || item.name;
}
