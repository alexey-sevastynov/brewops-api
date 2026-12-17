import type { TableAnalysisStructuredAnswer } from "../types/table-analysis";

export function parseStructuredAnswer(rawAnswer: string): TableAnalysisStructuredAnswer | null {
    const jsonCandidate = extractJsonObject(rawAnswer);

    if (!jsonCandidate) return null;

    try {
        const parsed: unknown = JSON.parse(jsonCandidate);

        if (!isRecord(parsed)) return null;

        const summary = toText(parsed.summary);

        if (!summary) return null;

        return {
            summary,
            highlights: toStringArray(parsed.highlights),
            recommendations: toStringArray(parsed.recommendations),
        };
    } catch {
        return null;
    }
}

function extractJsonObject(rawAnswer: string): string | null {
    const startIndex = rawAnswer.indexOf("{");
    const endIndex = rawAnswer.lastIndexOf("}");

    if (startIndex === -1 || endIndex === -1 || endIndex <= startIndex) return null;

    return rawAnswer.slice(startIndex, endIndex + 1);
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toText(value: unknown): string {
    if (typeof value === "string") return value.trim();
    if (typeof value === "number" || typeof value === "boolean") return String(value);

    return "";
}

function toStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) return [];

    return value.map(toText).filter((item) => item.length > 0);
}
