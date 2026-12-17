import { tableAnalysisLimits } from "../constants/table-analysis-labels";

export function splitTelegramMessage(text: string, maxLength = tableAnalysisLimits.telegramMessageMaxLength) {
    const normalized = text.trim();

    if (!normalized) return [];
    if (normalized.length <= maxLength) return [normalized];

    const chunks: string[] = [];
    let rest = normalized;

    while (rest.length > maxLength) {
        let cutIndex = rest.lastIndexOf("\n", maxLength);

        if (cutIndex < maxLength * 0.5) cutIndex = maxLength;

        chunks.push(rest.slice(0, cutIndex).trim());
        rest = rest.slice(cutIndex).trim();
    }

    if (rest) chunks.push(rest);

    return chunks;
}
