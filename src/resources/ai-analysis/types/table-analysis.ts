import type { WorkspacePlanKey } from "../../workspace/enums/workspace-plan-key";

export interface TableAnalysisColumn {
    label: string;
    type?: string;
}

export interface TableAnalysisUsage {
    dailyLimit: number | null;
    used: number;
    remaining: number | null;
}

export interface TableAnalysisStructuredAnswer {
    summary: string;
    highlights: string[];
    recommendations: string[];
}

export interface TableAnalysisResult {
    kind: "structured" | "text";
    presetId?: string;
    structured?: TableAnalysisStructuredAnswer;
    text?: string;
    model: string;
    usedFallback: boolean;
    rowsIncluded: number;
    rowsTotal: number;
    usage: TableAnalysisUsage;
}

export interface TableAnalysisPresetInfo {
    id: string;
    label: string;
}

export interface TableAnalysisModelsInfo {
    primary: string;
    fallback: string;
}

export interface TableAnalysisStatus {
    profileKey: string;
    presets: TableAnalysisPresetInfo[];
    models: TableAnalysisModelsInfo;
    usage: TableAnalysisUsage;
}

export interface TableAnalysisContext {
    workspaceId: string;
    planKey: WorkspacePlanKey;
}
