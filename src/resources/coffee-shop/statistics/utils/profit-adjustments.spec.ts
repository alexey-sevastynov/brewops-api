import { calculateInventoryAuditApportioned, calculateMonthlyExpenseApportioned } from "./profit-adjustments";

describe("calculateMonthlyExpenseApportioned", () => {
    it("apportions full monthly expense across all days of the period", () => {
        const result = calculateMonthlyExpenseApportioned(
            new Date(2026, 0, 1),
            new Date(2026, 0, 31, 23, 59, 59, 999),
            { amount: 3100, validFrom: new Date(2026, 0, 1) },
        );

        expect(result.activeDays).toBe(31);
        expect(result.amount).toBeCloseTo(3100, 8);
    });

    it("apportions only overlapping days of the period", () => {
        const result = calculateMonthlyExpenseApportioned(
            new Date(2026, 0, 1),
            new Date(2026, 0, 31, 23, 59, 59, 999),
            { amount: 3100, validFrom: new Date(2026, 0, 16) },
        );

        expect(result.activeDays).toBe(16);
        expect(result.amount).toBeCloseTo(1600, 8);
    });

    it("uses days in each calendar month when the period crosses a month boundary", () => {
        const result = calculateMonthlyExpenseApportioned(
            new Date(2026, 0, 31),
            new Date(2026, 1, 2, 23, 59, 59, 999),
            { amount: 3100, validFrom: new Date(2026, 0, 1) },
        );

        expect(result.activeDays).toBe(3);
        expect(result.amount).toBeCloseTo(100 + (3100 / 28) * 2, 8);
    });

    it("stops apportioning after validTo", () => {
        const result = calculateMonthlyExpenseApportioned(
            new Date(2026, 0, 1),
            new Date(2026, 0, 31, 23, 59, 59, 999),
            { amount: 3100, validFrom: new Date(2026, 0, 1), validTo: new Date(2026, 0, 10) },
        );

        expect(result.activeDays).toBe(10);
        expect(result.amount).toBeCloseTo(1000, 8);
    });

    it("returns zeros when validFrom is missing", () => {
        const result = calculateMonthlyExpenseApportioned(
            new Date(2026, 0, 1),
            new Date(2026, 0, 31, 23, 59, 59, 999),
            { amount: 3100 },
        );

        expect(result).toEqual({ amount: 0, activeDays: 0 });
    });
});

describe("calculateInventoryAuditApportioned", () => {
    const audit = {
        shortageAmount: 1000,
        surplusAmount: 500,
        validFrom: new Date(2026, 0, 1),
        validTo: new Date(2026, 0, 10),
    };

    it("apportions audit proportionally to overlapping days", () => {
        const result = calculateInventoryAuditApportioned(
            new Date(2026, 0, 6),
            new Date(2026, 0, 15, 23, 59, 59, 999),
            audit,
        );

        expect(result.overlapDays).toBe(5);
        expect(result.shortageAmount).toBeCloseTo(500, 8);
        expect(result.surplusAmount).toBeCloseTo(250, 8);
    });

    it("returns full amounts when the audit is fully inside the period", () => {
        const result = calculateInventoryAuditApportioned(
            new Date(2026, 0, 1),
            new Date(2026, 0, 31, 23, 59, 59, 999),
            audit,
        );

        expect(result.overlapDays).toBe(10);
        expect(result.shortageAmount).toBeCloseTo(1000, 8);
        expect(result.surplusAmount).toBeCloseTo(500, 8);
    });

    it("returns zeros when there is no overlap", () => {
        const result = calculateInventoryAuditApportioned(
            new Date(2026, 1, 1),
            new Date(2026, 1, 5, 23, 59, 59, 999),
            audit,
        );

        expect(result).toEqual({ shortageAmount: 0, surplusAmount: 0, overlapDays: 0 });
    });
});
