import {
    priceChangeTelegramLabels,
    priceChangeTelegramLimits,
} from "../../constants/telegram/price-change-telegram";
import { formatUah } from "../currency";
import { formatNumberFixed } from "../number";

export interface PriceChangeTelegramItem {
    name: string;
    previousPrice: number;
    currentPrice: number;
}

export interface PriceChangeTelegramInput {
    title: string;
    details?: string[];
    items: PriceChangeTelegramItem[];
    totalCount?: number;
}

interface PriceChangeTelegramSection {
    title: string;
    items: PriceChangeTelegramItem[];
}

export function buildPriceChangeTelegramMessage(input: PriceChangeTelegramInput): string | null {
    const increased = sortByChange(input.items.filter((item) => item.currentPrice > item.previousPrice));
    const decreased = sortByChange(input.items.filter((item) => item.currentPrice < item.previousPrice));

    if (!increased.length && !decreased.length) return null;

    const messageParts = [input.title];

    if (input.details?.length) {
        messageParts.push(input.details.join("\n"));
    }

    let remainingLength = priceChangeTelegramLimits.maxMessageLength - messageParts.join("\n\n").length;

    const sections: PriceChangeTelegramSection[] = [
        {
            title: priceChangeTelegramLabels.increased(increased.length),
            items: increased,
        },
        {
            title: priceChangeTelegramLabels.decreased(decreased.length),
            items: decreased,
        },
    ];

    for (const section of sections) {
        if (!section.items.length) continue;

        const sectionText = buildSectionText(section, remainingLength);

        messageParts.push(sectionText);
        remainingLength -= sectionText.length + 2;
    }

    const unchangedCount = (input.totalCount ?? input.items.length) - increased.length - decreased.length;

    if (unchangedCount > 0) {
        messageParts.push(priceChangeTelegramLabels.unchanged(unchangedCount));
    }

    return messageParts.join("\n\n");
}

function buildSectionText(section: PriceChangeTelegramSection, availableLength: number) {
    const lines = [section.title];
    const maxItems = Math.min(section.items.length, priceChangeTelegramLimits.maxItemsPerSection);
    let usedLength = section.title.length;
    let shownCount = 0;

    for (let itemIndex = 0; itemIndex < maxItems; itemIndex += 1) {
        const line = formatChangedItemLine(section.items[itemIndex]);

        if (usedLength + line.length + 1 > availableLength) break;

        lines.push(line);
        usedLength += line.length + 1;
        shownCount += 1;
    }

    const hiddenCount = section.items.length - shownCount;

    if (hiddenCount > 0) {
        lines.push(priceChangeTelegramLabels.moreItems(hiddenCount));
    }

    return lines.join("\n");
}

function formatChangedItemLine(item: PriceChangeTelegramItem) {
    return `• ${item.name} — ${formatNumberFixed(item.previousPrice)} → ${formatUah(item.currentPrice)}`;
}

function sortByChange(items: PriceChangeTelegramItem[]) {
    return [...items].sort(
        (firstItem, secondItem) =>
            Math.abs(secondItem.currentPrice - secondItem.previousPrice) -
            Math.abs(firstItem.currentPrice - firstItem.previousPrice),
    );
}
