import { formatUah } from "../../../common/utils/currency";
import { formatNumber, formatNumberFixed, roundToPrecision } from "../../../common/utils/number";
import { formatDateToDateTime } from "../../../common/utils/date/date";
import { primeCostTelegramLabels, primeCostTelegramLimits } from "./constants/kavapp-prime-cost-telegram";
import type { KavappPrimeCostSnapshot } from "./kavapp-prime-cost-schema";
import type { KavappPrimeCostDeltaItem } from "./types/kavapp-prime-cost-item";
import { getKavappPrimeCostChanges, hasKavappPrimeCostChanges } from "./utils/kavapp-prime-cost-changes";

type PrimeCostItemFormatter = (item: KavappPrimeCostDeltaItem) => string;

interface PrimeCostTelegramSection {
    title: string;
    items: KavappPrimeCostDeltaItem[];
    formatItem: PrimeCostItemFormatter;
}

export function buildKavappPrimeCostTelegramMessage(snapshot: KavappPrimeCostSnapshot): string | null {
    if (!snapshot.previousSyncDate) return null;

    const changes = getKavappPrimeCostChanges(snapshot);

    if (!hasKavappPrimeCostChanges(changes)) return null;

    const messageParts = [
        primeCostTelegramLabels.title,
        [
            primeCostTelegramLabels.syncDate(formatDateToDateTime(snapshot.syncDate)),
            primeCostTelegramLabels.previousSyncDate(formatDateToDateTime(snapshot.previousSyncDate)),
        ].join("\n"),
    ];

    let remainingLength = primeCostTelegramLimits.maxMessageLength - messageParts.join("\n\n").length;

    const sections: PrimeCostTelegramSection[] = [
        {
            title: primeCostTelegramLabels.increased(changes.increased.length),
            items: changes.increased,
            formatItem: formatChangedItemLine,
        },
        {
            title: primeCostTelegramLabels.decreased(changes.decreased.length),
            items: changes.decreased,
            formatItem: formatChangedItemLine,
        },
        {
            title: primeCostTelegramLabels.marginOnly(changes.marginOnly.length),
            items: changes.marginOnly,
            formatItem: formatMarginOnlyItemLine,
        },
    ];

    for (const section of sections) {
        if (!section.items.length) continue;

        const sectionText = buildSectionText(section, remainingLength);

        messageParts.push(sectionText);
        remainingLength -= sectionText.length + 2;
    }

    if (changes.unchangedCount > 0) {
        messageParts.push(primeCostTelegramLabels.unchanged(changes.unchangedCount));
    }

    return messageParts.join("\n\n");
}

function buildSectionText(section: PrimeCostTelegramSection, availableLength: number) {
    const lines = [section.title];
    const maxItems = Math.min(section.items.length, primeCostTelegramLimits.maxItemsPerSection);
    let usedLength = section.title.length;
    let shownCount = 0;

    for (let itemIndex = 0; itemIndex < maxItems; itemIndex += 1) {
        const line = section.formatItem(section.items[itemIndex]);

        if (usedLength + line.length + 1 > availableLength) break;

        lines.push(line);
        usedLength += line.length + 1;
        shownCount += 1;
    }

    const hiddenCount = section.items.length - shownCount;

    if (hiddenCount > 0) {
        lines.push(primeCostTelegramLabels.moreItems(hiddenCount));
    }

    return lines.join("\n");
}

function formatChangedItemLine(item: KavappPrimeCostDeltaItem) {
    const costDelta = item.costDelta ?? 0;
    const previousCost = roundToPrecision(item.cost - costDelta);
    const costDeltaParts = [formatSignedCurrencyDelta(costDelta)];

    if (item.costDeltaPercent !== null) {
        costDeltaParts.push(formatSignedPercentDelta(item.costDeltaPercent));
    }

    const costPart = `${formatNumberFixed(previousCost)} → ${formatUah(item.cost)} (${costDeltaParts.join(", ")})`;
    const marginPart = formatMarginChangePart(item);

    return `• ${item.name} — ${costPart}${marginPart ? ` · ${marginPart}` : ""}`;
}

function formatMarginOnlyItemLine(item: KavappPrimeCostDeltaItem) {
    return `• ${item.name} — ${formatMarginChangePart(item)}`;
}

function formatMarginChangePart(item: KavappPrimeCostDeltaItem) {
    if (item.marginDelta === null || item.marginDelta === 0) return "";

    const previousMargin = roundToPrecision(item.profitPercent - item.marginDelta);
    const marginDeltaPart = formatSignedMarginDelta(item.marginDelta);

    return `маржа ${formatPercentValue(previousMargin)} → ${formatPercentValue(item.profitPercent)} (${marginDeltaPart})`;
}

function formatPercentValue(value: number) {
    return `${formatNumber(value, 2)}%`;
}

function formatSignedCurrencyDelta(value: number) {
    return `${getDeltaSign(value)}${formatUah(Math.abs(value))}`;
}

function formatSignedPercentDelta(value: number) {
    return `${getDeltaSign(value)}${formatNumber(Math.abs(value), 2)}%`;
}

function formatSignedMarginDelta(value: number) {
    return `${getDeltaSign(value)}${formatNumber(Math.abs(value), 2)} в.п.`;
}

function getDeltaSign(value: number) {
    return value > 0 ? "+" : "−";
}
