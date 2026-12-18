import {
    kavappPrimeCostCategories,
    type KavappPrimeCostCategory,
} from "../../../../integrations/kavapp/types/prime-cost/kavapp-prime-cost-item";
import type { KavappPrimeCostChanges } from "../types/kavapp-prime-cost-changes";
import type { KavappPrimeCostDeltaItem } from "../types/kavapp-prime-cost-item";

type KavappPrimeCostItemsByCategory = Record<KavappPrimeCostCategory, KavappPrimeCostDeltaItem[]>;

export function getKavappPrimeCostChanges(source: KavappPrimeCostItemsByCategory): KavappPrimeCostChanges {
    const items = kavappPrimeCostCategories.flatMap((category) => source[category] ?? []);

    const increased: KavappPrimeCostDeltaItem[] = [];
    const decreased: KavappPrimeCostDeltaItem[] = [];
    const marginOnly: KavappPrimeCostDeltaItem[] = [];
    let unchangedCount = 0;

    for (const item of items) {
        if (item.costDelta === null) {
            unchangedCount += 1;
            continue;
        }

        if (item.costDelta > 0) {
            increased.push(item);
            continue;
        }

        if (item.costDelta < 0) {
            decreased.push(item);
            continue;
        }

        if (item.marginDelta !== null && item.marginDelta !== 0) {
            marginOnly.push(item);
            continue;
        }

        unchangedCount += 1;
    }

    return {
        increased: sortByCostDelta(increased),
        decreased: sortByCostDelta(decreased),
        marginOnly: sortByMarginDelta(marginOnly),
        unchangedCount,
    };
}

export function hasKavappPrimeCostChanges(changes: KavappPrimeCostChanges) {
    return Boolean(changes.increased.length || changes.decreased.length || changes.marginOnly.length);
}

function sortByCostDelta(items: KavappPrimeCostDeltaItem[]) {
    return [...items].sort(
        (firstItem, secondItem) => Math.abs(secondItem.costDelta ?? 0) - Math.abs(firstItem.costDelta ?? 0),
    );
}

function sortByMarginDelta(items: KavappPrimeCostDeltaItem[]) {
    return [...items].sort(
        (firstItem, secondItem) =>
            Math.abs(secondItem.marginDelta ?? 0) - Math.abs(firstItem.marginDelta ?? 0),
    );
}
