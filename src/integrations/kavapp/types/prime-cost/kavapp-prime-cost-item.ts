export const kavappPrimeCostCategories = ["drinks", "produces", "product", "kitchen"] as const;

export type KavappPrimeCostCategory = (typeof kavappPrimeCostCategories)[number];

export interface KavappPrimeCostRawItem {
    id?: string;
    article?: string;
    manufacturer?: string;
    name?: string;
    price?: string;
    cost?: string;
    diff?: string;
    profitPercent?: string;
    profit?: string;
}

export interface KavappPrimeCostRawResponse {
    drinks?: KavappPrimeCostRawItem[];
    produces?: KavappPrimeCostRawItem[];
    product?: KavappPrimeCostRawItem[];
    kitchen?: KavappPrimeCostRawItem[];
}

export interface KavappPrimeCostItem {
    id: string;
    article: string;
    manufacturer: string;
    name: string;
    price: number;
    cost: number;
    diff: number;
    profitPercent: number;
    profit: number;
}

export type KavappPrimeCostResponse = Record<KavappPrimeCostCategory, KavappPrimeCostItem[]>;
