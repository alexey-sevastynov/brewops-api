import type { OpenRouterMessage } from "../../../infra/ai/types";
import type { TableAnalysisColumn } from "../types/table-analysis";
import { plainTextAnswerContract, structuredAnswerContract } from "../constants/table-analysis-prompts";

export interface TableAnalysisPromptInput {
    systemPrompt: string;
    columns: TableAnalysisColumn[];
    rows: Record<string, unknown>[];
    totalRows: number;
    tableTitle?: string;
    task: string;
    mode: "structured" | "text";
    maxDataChars?: number | null;
}

export interface TableAnalysisPromptResult {
    messages: OpenRouterMessage[];
    includedRows: number;
}

export function buildTableAnalysisMessages(input: TableAnalysisPromptInput): TableAnalysisPromptResult {
    const formatContract = input.mode === "structured" ? structuredAnswerContract : plainTextAnswerContract;
    const columnLabels = input.columns.map((column) => column.label);
    const allRows = input.rows.map((row) => columnLabels.map((label) => row[label] ?? null));
    const rows = trimRowsToBudget(input, columnLabels, allRows);
    const tableData = {
        tableTitle: input.tableTitle ?? "",
        totalRows: input.totalRows,
        includedRows: rows.length,
        columns: columnLabels,
        rows,
    };
    const dataBlock = `<TABLE_DATA>\n${JSON.stringify(tableData)}\n</TABLE_DATA>`;
    const taskLabel = input.mode === "structured" ? "TASK" : "USER_QUESTION";

    return {
        includedRows: rows.length,
        messages: [
            { role: "system", content: `${input.systemPrompt}\n\n${formatContract}` },
            { role: "user", content: `${dataBlock}\n\n${taskLabel}: ${input.task}` },
        ],
    };
}

function trimRowsToBudget(
    input: TableAnalysisPromptInput,
    columnLabels: string[],
    rows: unknown[][],
): unknown[][] {
    const maxDataChars = input.maxDataChars;

    if (!maxDataChars) return rows;

    let currentRows = rows;

    while (currentRows.length > 1) {
        const currentLength = JSON.stringify(buildTableData(input, columnLabels, currentRows)).length;

        if (currentLength <= maxDataChars) break;

        const nextCount = Math.max(1, Math.floor(currentRows.length * (maxDataChars / currentLength)) - 1);

        currentRows = currentRows.slice(0, Math.min(nextCount, currentRows.length - 1));
    }

    return currentRows;
}

function buildTableData(input: TableAnalysisPromptInput, columnLabels: string[], rows: unknown[][]) {
    return {
        tableTitle: input.tableTitle ?? "",
        totalRows: input.totalRows,
        includedRows: rows.length,
        columns: columnLabels,
        rows,
    };
}
