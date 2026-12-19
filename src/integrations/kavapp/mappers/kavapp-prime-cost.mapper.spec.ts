import { KavappPrimeCostMapper } from "./kavapp-prime-cost.mapper";

describe("KavappPrimeCostMapper", () => {
    it("maps raw items and converts numeric strings", () => {
        const response = KavappPrimeCostMapper.map({
            drinks: [
                {
                    id: "1",
                    article: "A-1",
                    manufacturer: "Manufacturer",
                    name: "Чай",
                    price: "10.5",
                    cost: "5.57",
                    diff: "1.2",
                    profitPercent: "88.86",
                    profit: "4.93",
                },
            ],
        });

        expect(response.drinks).toEqual([
            {
                id: "1",
                article: "A-1",
                manufacturer: "Manufacturer",
                name: "Чай",
                price: 10.5,
                cost: 5.57,
                diff: 1.2,
                profitPercent: 88.86,
                profit: 4.93,
            },
        ]);
        expect(response.produces).toEqual([]);
        expect(response.product).toEqual([]);
        expect(response.kitchen).toEqual([]);
    });

    it("skips items without name", () => {
        const response = KavappPrimeCostMapper.map({
            kitchen: [
                { id: "1", cost: "5.57" },
                { id: "2", name: "Борщ" },
            ],
        });

        expect(response.kitchen).toHaveLength(1);
        expect(response.kitchen[0].name).toBe("Борщ");
    });

    it("fills defaults for empty fields", () => {
        const response = KavappPrimeCostMapper.map({ product: [{ name: "Печиво" }] });

        expect(response.product[0]).toEqual({
            id: "",
            article: "",
            manufacturer: "",
            name: "Печиво",
            price: 0,
            cost: 0,
            diff: 0,
            profitPercent: 0,
            profit: 0,
        });
    });

    it("treats empty or invalid numeric strings as zero", () => {
        const response = KavappPrimeCostMapper.map({
            produces: [{ name: "Молоко", cost: "", price: "not-a-number" }],
        });

        expect(response.produces[0]).toMatchObject({ cost: 0, price: 0 });
    });
});
