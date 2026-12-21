import {
    getInventoryProblems,
    getLoginProblems,
    getPriceProblems,
    getPrimeCostProblems,
    getUsedIngredientsProblems,
} from "./kavapp-response.guards";

const validPrimeCostItem = {
    id: "1",
    name: "Чай",
    price: "10.5",
    cost: "5.57",
    profitPercent: "88.86",
    profit: "4.93",
};

describe("getPrimeCostProblems", () => {
    it("returns no problems for valid response", () => {
        const response = { drinks: [validPrimeCostItem], produces: [], product: [], kitchen: [] };

        expect(getPrimeCostProblems(response)).toEqual([]);
    });

    it("returns problem when response is not an object", () => {
        expect(getPrimeCostProblems([])).toEqual(["response: expected object"]);
    });

    it("reports missing category array", () => {
        const response = { drinks: [validPrimeCostItem], produces: [], product: [] };

        expect(getPrimeCostProblems(response)).toContain("kitchen: expected array");
    });

    it("reports renamed or missing numeric field", () => {
        const response = {
            drinks: [{ ...validPrimeCostItem, cost: undefined }],
            produces: [],
            product: [],
            kitchen: [],
        };

        expect(getPrimeCostProblems(response)).toContain("drinks[0].cost: expected number");
    });

    it("reports item without name", () => {
        const response = {
            drinks: [{ ...validPrimeCostItem, name: "" }],
            produces: [],
            product: [],
            kitchen: [],
        };

        expect(getPrimeCostProblems(response)).toContain("drinks[0].name: expected non-empty string");
    });
});

describe("getInventoryProblems", () => {
    const validInventoryItem = {
        article: "A-1",
        manufacturer: "Manufacturer",
        name: "Молоко",
        type: "2",
        itemcount: 5,
        units: "2",
        itemPrice: 30.5,
        itemsCost: 152.5,
    };

    it("returns no problems for valid response", () => {
        const response = { cup: [], ingredient: [validInventoryItem], product: [], kitchen: [] };

        expect(getInventoryProblems(response)).toEqual([]);
    });

    it("reports item with renamed itemcount field", () => {
        const response = {
            cup: [],
            ingredient: [{ ...validInventoryItem, itemcount: undefined, itemCount: 5 }],
            product: [],
            kitchen: [],
        };

        expect(getInventoryProblems(response)).toContain("ingredient[0].itemcount: expected number");
    });
});

describe("getPriceProblems", () => {
    const validPriceItem = {
        itemid: "1",
        name: "Чай",
        pack: 100,
        packPrice: 62.37,
        type: "2",
        units: "2",
        unitsName: "g",
    };

    it("returns no problems for valid response", () => {
        const response = { cup: [], ingredient: [validPriceItem], product: [], kitchen: [] };

        expect(getPriceProblems(response)).toEqual([]);
    });

    it("reports item without identifier and price", () => {
        const response = {
            cup: [],
            ingredient: [{ ...validPriceItem, itemid: "", packPrice: "not-a-number" }],
            product: [],
            kitchen: [],
        };

        const problems = getPriceProblems(response);

        expect(problems).toContain("ingredient[0].itemid: expected identifier");
        expect(problems).toContain("ingredient[0].packPrice: expected number");
    });

    it("accepts empty category placeholder item", () => {
        const response = {
            cup: [],
            ingredient: [validPriceItem],
            product: [],
            kitchen: [{ message: "Дані відсутні" }],
        };

        expect(getPriceProblems(response)).toEqual([]);
    });

    it("still reports non-placeholder items without fields", () => {
        const response = {
            cup: [],
            ingredient: [],
            product: [],
            kitchen: [{ message: "Дані відсутні", name: "X" }],
        };

        expect(getPriceProblems(response)).toContain("kitchen[0].itemid: expected identifier");
    });
});

describe("getUsedIngredientsProblems", () => {
    it("returns no problems for valid response", () => {
        const response = [{ itemType: 2, name: "Молоко", value: "1.5", totalPrice: "45.75" }];

        expect(getUsedIngredientsProblems(response)).toEqual([]);
    });

    it("reports non-array response", () => {
        expect(getUsedIngredientsProblems({})).toEqual(["response: expected array"]);
    });
});

describe("getLoginProblems", () => {
    it("returns no problems for response with token", () => {
        const response = { error: null, message: null, data: { token: "token-1" } };

        expect(getLoginProblems(response)).toEqual([]);
    });

    it("skips validation when response has business error", () => {
        const response = { error: "Invalid credentials", message: null, data: null };

        expect(getLoginProblems(response)).toEqual([]);
    });

    it("reports missing token when there is no error", () => {
        const response = { error: null, message: null, data: {} };

        expect(getLoginProblems(response)).toEqual(["data.token: expected non-empty string"]);
    });
});
