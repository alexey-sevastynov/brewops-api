import { kavappInventoryPresetLabels } from "./table-analysis-labels";
import {
    genericTableAnalysisSystemPrompt,
    kavappInventoryPresetPrompts,
    kavappInventorySystemPrompt,
} from "./table-analysis-prompts";

export interface TableAnalysisPreset {
    id: string;
    label: string;
    prompt: string;
}

export interface TableAnalysisProfile {
    key: string;
    systemPrompt: string;
    presets: TableAnalysisPreset[];
}

export const genericTableAnalysisProfileKey = "generic";
export const kavappInventoryProfileKey = "kavappInventory";

const genericTableAnalysisProfile: TableAnalysisProfile = {
    key: genericTableAnalysisProfileKey,
    systemPrompt: genericTableAnalysisSystemPrompt,
    presets: [],
};

const kavappInventoryProfile: TableAnalysisProfile = {
    key: kavappInventoryProfileKey,
    systemPrompt: kavappInventorySystemPrompt,
    presets: [
        {
            id: "order-first",
            label: kavappInventoryPresetLabels.orderFirst,
            prompt: kavappInventoryPresetPrompts.orderFirst,
        },
        {
            id: "frozen-money",
            label: kavappInventoryPresetLabels.frozenMoney,
            prompt: kavappInventoryPresetPrompts.frozenMoney,
        },
        {
            id: "no-movement",
            label: kavappInventoryPresetLabels.noMovement,
            prompt: kavappInventoryPresetPrompts.noMovement,
        },
        {
            id: "purchase-plan-14d",
            label: kavappInventoryPresetLabels.purchasePlan14d,
            prompt: kavappInventoryPresetPrompts.purchasePlan14d,
        },
    ],
};

export const tableAnalysisProfiles: Record<string, TableAnalysisProfile> = {
    [kavappInventoryProfileKey]: kavappInventoryProfile,
};

export function resolveTableAnalysisProfile(profileKey?: string): TableAnalysisProfile {
    if (!profileKey) return genericTableAnalysisProfile;

    return tableAnalysisProfiles[profileKey] ?? genericTableAnalysisProfile;
}
