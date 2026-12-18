import { formatDateToDateTime } from "../../../common/utils/date/date";
import { roundToPrecision } from "../../../common/utils/number";
import {
    buildPriceChangeTelegramMessage,
    type PriceChangeTelegramItem,
} from "../../../common/utils/telegram/price-change-telegram";
import {
    kavappPrimeCostCategories,
    type KavappPrimeCostCategory,
} from "../../../integrations/kavapp/types/prime-cost/kavapp-prime-cost-item";
import { primeCostTelegramLabels } from "./constants/kavapp-prime-cost-telegram";
import type { KavappPrimeCostSnapshot } from "./kavapp-prime-cost-schema";
import type { KavappPrimeCostDeltaItem } from "./types/kavapp-prime-cost-item";

type KavappPrimeCostItemsByCategory = Record<KavappPrimeCostCategory, KavappPrimeCostDeltaItem[]>;

export function buildKavappPrimeCostTelegramMessage(snapshot: KavappPrimeCostSnapshot): string | null {
    if (!snapshot.previousSyncDate) return null;

    const items = getPrimeCostTelegramItems(snapshot);

    return buildPriceChangeTelegramMessage({
        title: primeCostTelegramLabels.title,
        details: [
            primeCostTelegramLabels.syncDate(formatDateToDateTime(snapshot.syncDate)),
            primeCostTelegramLabels.previousSyncDate(formatDateToDateTime(snapshot.previousSyncDate)),
        ],
        items,
        totalCount: items.length,
    });
}

function getPrimeCostTelegramItems(source: KavappPrimeCostItemsByCategory): PriceChangeTelegramItem[] {
    const items = kavappPrimeCostCategories.flatMap((category) => source[category] ?? []);

    return items.map((item) => ({
        name: item.name,
        previousPrice: roundToPrecision(item.cost - (item.costDelta ?? 0)),
        currentPrice: item.cost,
    }));
}
