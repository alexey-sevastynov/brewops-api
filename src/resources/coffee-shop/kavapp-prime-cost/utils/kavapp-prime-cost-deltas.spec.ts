import {
    createPrimeCostItem,
    createPrimeCostResponse,
} from "../../../../../test/factories/kavapp-prime-cost.factory";
import { buildKavappPrimeCostDeltas } from "./kavapp-prime-cost-deltas";

describe("buildKavappPrimeCostDeltas", () => {
    it("sets all deltas to null when there is no previous snapshot", () => {
        const current = createPrimeCostResponse({ drinks: [createPrimeCostItem()] });

        const deltas = buildKavappPrimeCostDeltas(current, null);

        expect(deltas.drinks[0]).toMatchObject({
            costDelta: null,
            costDeltaPercent: null,
            marginDelta: null,
        });
    });

    it("calculates cost delta, percent and margin delta by item id", () => {
        const previous = createPrimeCostResponse({
            drinks: [
                createPrimeCostItem({
                    id: "drink-1",
                    name: "Чай старий",
                    cost: 5.57,
                    profitPercent: 88.86,
                }),
            ],
        });
        const current = createPrimeCostResponse({
            drinks: [
                createPrimeCostItem({
                    id: "drink-1",
                    name: "Чай новий",
                    cost: 5.59,
                    profitPercent: 88.82,
                }),
            ],
        });

        const deltas = buildKavappPrimeCostDeltas(current, previous);

        expect(deltas.drinks[0]).toMatchObject({
            name: "Чай новий",
            costDelta: 0.02,
            costDeltaPercent: 0.36,
            marginDelta: -0.04,
        });
    });

    it("matches items by name when id is empty", () => {
        const previous = createPrimeCostResponse({
            kitchen: [createPrimeCostItem({ id: "", name: "Соус", cost: 10, profitPercent: 50 })],
        });
        const current = createPrimeCostResponse({
            kitchen: [createPrimeCostItem({ id: "", name: "Соус", cost: 11, profitPercent: 55 })],
        });

        const deltas = buildKavappPrimeCostDeltas(current, previous);

        expect(deltas.kitchen[0]).toMatchObject({
            costDelta: 1,
            costDeltaPercent: 10,
            marginDelta: 5,
        });
    });

    it("sets cost delta percent to null when previous cost is zero", () => {
        const previous = createPrimeCostResponse({
            product: [createPrimeCostItem({ id: "product-1", cost: 0, profitPercent: 0 })],
        });
        const current = createPrimeCostResponse({
            product: [createPrimeCostItem({ id: "product-1", cost: 5, profitPercent: 100 })],
        });

        const deltas = buildKavappPrimeCostDeltas(current, previous);

        expect(deltas.product[0]).toMatchObject({
            costDelta: 5,
            costDeltaPercent: null,
            marginDelta: 100,
        });
    });

    it("sets deltas to null for new items", () => {
        const previous = createPrimeCostResponse({ drinks: [createPrimeCostItem({ name: "Чай" })] });
        const current = createPrimeCostResponse({
            drinks: [createPrimeCostItem({ id: "drink-2", name: "Лате" })],
        });

        const deltas = buildKavappPrimeCostDeltas(current, previous);

        expect(deltas.drinks[0]).toMatchObject({
            costDelta: null,
            costDeltaPercent: null,
            marginDelta: null,
        });
    });

    it("matches items only inside the same category", () => {
        const previous = createPrimeCostResponse({
            kitchen: [createPrimeCostItem({ id: "", name: "Чай", cost: 10 })],
        });
        const current = createPrimeCostResponse({
            drinks: [createPrimeCostItem({ id: "", name: "Чай", cost: 12 })],
            kitchen: [createPrimeCostItem({ id: "", name: "Чай", cost: 11 })],
        });

        const deltas = buildKavappPrimeCostDeltas(current, previous);

        expect(deltas.drinks[0].costDelta).toBeNull();
        expect(deltas.kitchen[0].costDelta).toBe(1);
    });

    it("does not include items removed from the current snapshot", () => {
        const previous = createPrimeCostResponse({
            drinks: [
                createPrimeCostItem({ id: "drink-1", name: "Чай" }),
                createPrimeCostItem({ id: "drink-2", name: "Лате" }),
            ],
        });
        const current = createPrimeCostResponse({
            drinks: [createPrimeCostItem({ id: "drink-1", name: "Чай" })],
        });

        const deltas = buildKavappPrimeCostDeltas(current, previous);

        expect(deltas.drinks).toHaveLength(1);
        expect(deltas.drinks[0].name).toBe("Чай");
    });

    it("rounds floating point deltas", () => {
        const previous = createPrimeCostResponse({
            drinks: [createPrimeCostItem({ id: "drink-1", cost: 26.89 })],
        });
        const current = createPrimeCostResponse({
            drinks: [createPrimeCostItem({ id: "drink-1", cost: 26.83 })],
        });

        const deltas = buildKavappPrimeCostDeltas(current, previous);

        expect(deltas.drinks[0]).toMatchObject({
            costDelta: -0.06,
            costDeltaPercent: -0.22,
        });
    });
});
