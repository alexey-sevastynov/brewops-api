import { isArray, isNumber, isObject, isString } from "../../../common/utils/guards";
import { kavappInventoryItemTypes } from "../constants/kavapp-inventory";
import { kavappPrimeCostCategories } from "../types/prime-cost/kavapp-prime-cost-item";

type ItemProblemsGetter = (item: Record<string, unknown>, path: string) => string[];

export function getLoginProblems(raw: unknown): string[] {
    if (!isRecord(raw)) return ["response: expected object"];
    if (raw.error) return [];

    if (!isRecord(raw.data)) return ["data: expected object"];

    return isString(raw.data.token) && raw.data.token ? [] : ["data.token: expected non-empty string"];
}

export function getPrimeCostProblems(raw: unknown): string[] {
    return getCategoryProblems(raw, kavappPrimeCostCategories, (item, path) => [
        ...getTextProblems(item, path, ["name"]),
        ...getNumberProblems(item, path, ["price", "cost", "profitPercent", "profit"]),
    ]);
}

export function getInventoryProblems(raw: unknown): string[] {
    return getCategoryProblems(raw, kavappInventoryItemTypes, (item, path) => [
        ...getTextProblems(item, path, ["name"]),
        ...getNumberProblems(item, path, ["itemcount", "itemPrice", "itemsCost"]),
    ]);
}

export function getPriceProblems(raw: unknown): string[] {
    return getCategoryProblems(raw, kavappInventoryItemTypes, (item, path) => [
        ...getTextProblems(item, path, ["name"]),
        ...getIdentifierProblems(item, path, ["itemid"]),
        ...getNumberProblems(item, path, ["pack", "packPrice"]),
    ]);
}

export function getUsedIngredientsProblems(raw: unknown): string[] {
    return getItemsProblems(raw, "response", (item, path) => [
        ...getTextProblems(item, path, ["name"]),
        ...getIdentifierProblems(item, path, ["itemType"]),
        ...getNumberProblems(item, path, ["value", "totalPrice"]),
    ]);
}

function getCategoryProblems(raw: unknown, categories: readonly string[], getProblems: ItemProblemsGetter) {
    if (!isRecord(raw)) return ["response: expected object"];

    return categories.flatMap((category) => getItemsProblems(raw[category], category, getProblems));
}

function getItemsProblems(raw: unknown, path: string, getProblems: ItemProblemsGetter): string[] {
    if (!isArray(raw)) return [`${path}: expected array`];

    return raw.flatMap((item, index) => {
        const itemPath = `${path}[${index}]`;

        if (isEmptyCategoryPlaceholderItem(item)) return [];
        if (!isRecord(item)) return [`${itemPath}: expected object`];

        return getProblems(item, itemPath);
    });
}

export function isEmptyCategoryPlaceholderItem(value: unknown): value is { message: string } {
    return isRecord(value) && Object.keys(value).length === 1 && isFilledString(value.message);
}

function getTextProblems(item: Record<string, unknown>, path: string, fields: string[]) {
    return fields
        .filter((field) => !isFilledString(item[field]))
        .map((field) => `${path}.${field}: expected non-empty string`);
}

function getIdentifierProblems(item: Record<string, unknown>, path: string, fields: string[]) {
    return fields
        .filter((field) => !isFilledIdentifier(item[field]))
        .map((field) => `${path}.${field}: expected identifier`);
}

function getNumberProblems(item: Record<string, unknown>, path: string, fields: string[]) {
    return fields
        .filter((field) => !isNumericValue(item[field]))
        .map((field) => `${path}.${field}: expected number`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return isObject(value) && !isArray(value);
}

function isFilledString(value: unknown) {
    return isString(value) && value.trim() !== "";
}

function isFilledIdentifier(value: unknown) {
    if (isNumber(value)) return Number.isFinite(value);

    return isFilledString(value);
}

function isNumericValue(value: unknown) {
    if (isNumber(value)) return Number.isFinite(value);
    if (!isString(value)) return false;

    return value.trim() !== "" && Number.isFinite(Number(value));
}
