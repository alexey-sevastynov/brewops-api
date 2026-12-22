import { Types, type Model } from "mongoose";
import { getEndOfDay, getStartOfDay, getStartOfMonth } from "../../../common/lib/date";
import { round } from "../../../common/lib/math";
import type { DailyReportDocument } from "../daily-report/daily-report-schema";
import type { ExpenseReportDocument } from "../expense-report/expense-report-schema";
import type { InventoryAuditDocument } from "../inventory-audit/inventory-audit-schema";
import type { OwnerWithdrawalDocument } from "../owner-withdrawal/owner-withdrawal-schema";
import type { FacilityExpenseDocument } from "../facility-expense/facility-expense-schema";
import type { ExchangeRateService } from "./services/exchange-rate.service";
import { StatisticsService } from "./statistics.service";
import {
    calculateInventoryAuditApportioned,
    calculateMonthlyExpenseApportioned,
} from "./utils/profit-adjustments";

interface LeanQueryMock {
    select: jest.Mock;
    populate: jest.Mock;
    lean: jest.Mock;
    exec: jest.Mock;
}

interface StatisticsModels {
    dailyReportModel: Model<DailyReportDocument>;
    expenseReportModel: Model<ExpenseReportDocument>;
    inventoryAuditModel: Model<InventoryAuditDocument>;
    ownerWithdrawalModel: Model<OwnerWithdrawalDocument>;
    facilityExpenseModel: Model<FacilityExpenseDocument>;
    exchangeRateService: ExchangeRateService;
}

const coffeeShopId = "64b7f0c2a1b2c3d4e5f60718";
const dateRange = { from: "2026-01-01", to: "2026-01-31" };

describe("StatisticsService", () => {
    it("starts all independent queries before awaiting any of them", async () => {
        const pendingResolvers: Array<() => void> = [];
        const createDeferredLeanQuery = () => {
            const query: LeanQueryMock = {
                select: jest.fn(),
                populate: jest.fn(),
                lean: jest.fn(),
                exec: jest.fn(
                    () =>
                        new Promise<unknown[]>((resolve) => {
                            pendingResolvers.push(() => resolve([]));
                        }),
                ),
            };
            query.select.mockReturnValue(query);
            query.populate.mockReturnValue(query);
            query.lean.mockReturnValue(query);

            return query;
        };
        const createDeferredAggregate = () =>
            jest.fn(
                () =>
                    new Promise<unknown[]>((resolve) => {
                        pendingResolvers.push(() => resolve([]));
                    }),
            );

        const findDailyReports = jest.fn(() => createDeferredLeanQuery());
        const findExpenseReports = jest.fn(() => createDeferredLeanQuery());
        const findInventoryAudits = jest.fn(() => createDeferredLeanQuery());
        const aggregateOwnerWithdrawals = createDeferredAggregate();
        const aggregateFacilityExpenses = createDeferredAggregate();
        const getUsdToUahRate = jest.fn().mockResolvedValue({ rate: 41.4, updatedAt: new Date() });

        const service = createService({
            dailyReportModel: { find: findDailyReports } as unknown as Model<DailyReportDocument>,
            expenseReportModel: { find: findExpenseReports } as unknown as Model<ExpenseReportDocument>,
            inventoryAuditModel: { find: findInventoryAudits } as unknown as Model<InventoryAuditDocument>,
            ownerWithdrawalModel: {
                aggregate: aggregateOwnerWithdrawals,
            } as unknown as Model<OwnerWithdrawalDocument>,
            facilityExpenseModel: {
                aggregate: aggregateFacilityExpenses,
            } as unknown as Model<FacilityExpenseDocument>,
            exchangeRateService: { getUsdToUahRate } as unknown as ExchangeRateService,
        });

        const statisticsPromise = service.getStatistics(coffeeShopId, dateRange);

        expect(findDailyReports).toHaveBeenCalledTimes(1);
        expect(findExpenseReports).toHaveBeenCalledTimes(2);
        expect(findInventoryAudits).toHaveBeenCalledTimes(1);
        expect(aggregateOwnerWithdrawals).toHaveBeenCalledTimes(2);
        expect(aggregateFacilityExpenses).toHaveBeenCalledTimes(1);
        expect(getUsdToUahRate).toHaveBeenCalledTimes(1);
        expect(pendingResolvers).toHaveLength(7);

        pendingResolvers.forEach((resolvePending) => resolvePending());

        const statistics = await statisticsPromise;

        expect(statistics.totalRevenue).toBe(0);
    });

    it("computes statistics from projected documents and aggregation totals", async () => {
        const startOfDay = getStartOfDay(dateRange.from);
        const endOfDay = getEndOfDay(dateRange.to);
        const employeeId = new Types.ObjectId("64b7f0c2a1b2c3d4e5f60719");
        const firstReportDate = new Date("2026-01-10T00:00:00.000Z");
        const secondReportDate = new Date("2026-01-20T00:00:00.000Z");
        const dailyReports = [
            createDailyReport({
                date: firstReportDate,
                employee: { _id: employeeId, name: "Anna" },
                totalRevenue: 1000,
                cashRevenue: 600,
                terminalRevenue: 400,
                costOfGoods: 300,
                productWriteOffs: 20,
                acquiringFee: 10,
                netProfit: 400,
                employeeBonus: 50,
                employeeTotalSalary: 250,
                cashPercent: 60,
                terminalPercent: 40,
                costPercent: 30,
                writeOffPercent: 2,
                salaryPercent: 25,
                totalChecks: 10,
                averageCheck: 100,
                totalItemsSold: 25,
                itemsPerCheck: 2.5,
                kavappSales: {
                    summary: { totalRevenue: 800, totalChecks: 10, averageCheck: 100, totalItemsSold: 25 },
                },
            }),
            createDailyReport({
                date: secondReportDate,
                employee: { _id: employeeId, name: "Anna" },
                totalRevenue: 500,
                cashRevenue: 500,
                terminalRevenue: 0,
                costOfGoods: 100,
                productWriteOffs: 0,
                acquiringFee: 0,
                netProfit: 250,
                employeeBonus: 0,
                employeeTotalSalary: 200,
                cashPercent: 100,
                terminalPercent: 0,
                costPercent: 20,
                writeOffPercent: 0,
                salaryPercent: 40,
            }),
        ];
        const dailyExpenses = [
            { title: "Coffee", description: "beans", amount: 100 },
            { title: "Coffee", description: "beans", amount: 50 },
            { title: "Milk", amount: 25 },
        ];
        const monthlyExpense = {
            title: "Rent",
            description: "monthly",
            amount: 3100,
            validFrom: new Date("2026-01-01T00:00:00.000Z"),
        };
        const inventoryAudit = {
            title: "Beans",
            description: "audit",
            shortageAmount: 1000,
            surplusAmount: 400,
            validFrom: new Date("2026-01-01T00:00:00.000Z"),
            validTo: new Date("2026-01-10T00:00:00.000Z"),
        };
        const dailyReportsQuery = createLeanQuery(dailyReports);
        const dailyExpensesQuery = createLeanQuery(dailyExpenses);
        const monthlyExpensesQuery = createLeanQuery([monthlyExpense]);
        const inventoryAuditsQuery = createLeanQuery([inventoryAudit]);
        const aggregateOwnerWithdrawals = jest
            .fn()
            .mockResolvedValueOnce([{ totalAmount: 5000, count: 2 }])
            .mockResolvedValueOnce([{ totalAmount: 20000, count: 7 }]);
        const aggregateFacilityExpenses = jest.fn().mockResolvedValue([{ totalAmount: 5000, count: 2 }]);
        const rateUpdatedAt = new Date("2026-01-15T10:00:00.000Z");
        const getUsdToUahRate = jest.fn().mockResolvedValue({ rate: 40, updatedAt: rateUpdatedAt });
        const service = createService({
            dailyReportModel: {
                find: jest.fn(() => dailyReportsQuery),
            } as unknown as Model<DailyReportDocument>,
            expenseReportModel: {
                find: jest
                    .fn()
                    .mockReturnValueOnce(dailyExpensesQuery)
                    .mockReturnValueOnce(monthlyExpensesQuery),
            } as unknown as Model<ExpenseReportDocument>,
            inventoryAuditModel: {
                find: jest.fn(() => inventoryAuditsQuery),
            } as unknown as Model<InventoryAuditDocument>,
            ownerWithdrawalModel: {
                aggregate: aggregateOwnerWithdrawals,
            } as unknown as Model<OwnerWithdrawalDocument>,
            facilityExpenseModel: {
                aggregate: aggregateFacilityExpenses,
            } as unknown as Model<FacilityExpenseDocument>,
            exchangeRateService: { getUsdToUahRate } as unknown as ExchangeRateService,
        });

        const statistics = await service.getStatistics(coffeeShopId, dateRange);

        expect(dailyReportsQuery.populate).toHaveBeenCalledWith({ path: "employee", select: "name" });
        expect(dailyReportsQuery.select).toHaveBeenCalledWith(expect.stringContaining("kavappSales.summary"));
        expect(dailyReportsQuery.lean).toHaveBeenCalled();
        expect(dailyExpensesQuery.select).toHaveBeenCalledWith("title description amount");
        expect(monthlyExpensesQuery.select).toHaveBeenCalledWith(
            "title description amount validFrom validTo",
        );
        expect(inventoryAuditsQuery.select).toHaveBeenCalledWith(
            "title description shortageAmount surplusAmount validFrom validTo",
        );

        const coffeeShopObjectId = new Types.ObjectId(coffeeShopId);
        const expectedGroup = {
            $group: { _id: null, totalAmount: { $sum: { $ifNull: ["$amount", 0] } }, count: { $sum: 1 } },
        };
        expect(aggregateOwnerWithdrawals).toHaveBeenNthCalledWith(1, [
            {
                $match: {
                    coffeeShopId: coffeeShopObjectId,
                    withdrawalDate: { $gte: startOfDay, $lte: endOfDay },
                },
            },
            expectedGroup,
        ]);
        expect(aggregateOwnerWithdrawals).toHaveBeenNthCalledWith(2, [
            { $match: { coffeeShopId: coffeeShopObjectId } },
            expectedGroup,
        ]);
        expect(aggregateFacilityExpenses).toHaveBeenCalledWith([
            { $match: { coffeeShopId: coffeeShopObjectId, period: getStartOfMonth(startOfDay) } },
            expectedGroup,
        ]);

        expect(statistics.totalRevenue).toBe(1500);
        expect(statistics.cashRevenue).toBe(1100);
        expect(statistics.terminalRevenue).toBe(400);
        expect(statistics.costOfGoods).toBe(400);
        expect(statistics.productWriteOffs).toBe(20);
        expect(statistics.acquiringFee).toBe(10);
        expect(statistics.netProfit).toBe(650);
        expect(statistics.totalShifts).toBe(2);
        expect(statistics.employees).toEqual([
            expect.objectContaining({
                name: "Anna",
                shifts: 2,
                basicSalary: 400,
                bonuses: 50,
                totalSalary: 450,
                averageRevenuePerShift: 750,
                averageChecksPerShift: 10,
                averageCheck: 80,
                averageItemsSoldPerShift: 25,
                averageItemsPerCheck: 2.5,
            }),
        ]);
        expect(statistics.percentages.salaryPercent).toBe(30);
        expect(statistics.highlights?.revenue).toEqual({
            max: { date: firstReportDate, value: 1000, employeeName: "Anna" },
            min: { date: secondReportDate, value: 500, employeeName: "Anna" },
        });

        expect(statistics.expensesBreakdown?.dailyExpenses).toEqual({
            totalAmount: 175,
            expenseItems: [
                { title: "Coffee", amount: 150, description: "beans", type: "daily", count: 2 },
                { title: "Milk", amount: 25, description: undefined, type: "daily", count: 1 },
            ],
        });

        const expectedMonthly = calculateMonthlyExpenseApportioned(startOfDay, endOfDay, monthlyExpense);
        expect(statistics.expensesBreakdown?.monthlyExpenses).toEqual({
            totalAmount: round(expectedMonthly.amount),
            expenseItems: [
                {
                    title: "Rent",
                    amount: round(expectedMonthly.amount),
                    description: "monthly",
                    type: "monthly",
                    count: expectedMonthly.activeDays,
                },
            ],
        });

        const expectedAudit = calculateInventoryAuditApportioned(startOfDay, endOfDay, inventoryAudit);
        const expectedAdjustment = round(expectedAudit.surplusAmount - expectedAudit.shortageAmount);
        const expectedShortageItem = {
            productTitle: "Beans",
            periodAmount: round(expectedAudit.shortageAmount),
            description: "audit",
            activeDays: expectedAudit.overlapDays,
        };
        const expectedSurplusItem = {
            productTitle: "Beans",
            periodAmount: round(expectedAudit.surplusAmount),
            description: "audit",
            activeDays: expectedAudit.overlapDays,
        };
        expect(statistics.inventoryAuditTotals).toEqual({
            shortage: {
                totalAmount: round(expectedAudit.shortageAmount),
                items: [expectedShortageItem],
            },
            surplus: {
                totalAmount: round(expectedAudit.surplusAmount),
                items: [expectedSurplusItem],
            },
            inventoryAuditAdjustmentAmount: expectedAdjustment,
        });

        const totalExpenses = 175 + expectedMonthly.amount;
        expect(statistics.totalExpenses).toBe(round(totalExpenses));
        expect(statistics.netProfitAfterExpenses).toBe(round(650 - totalExpenses + expectedAdjustment));

        expect(statistics.ownerWithdrawals).toEqual({
            selectedPeriod: { totalAmountUah: 5000, totalAmountUsd: 125, count: 2 },
            allTime: { totalAmountUah: 20000, totalAmountUsd: 500, count: 7 },
            exchangeRate: 40,
            rateUpdatedAt,
        });
        expect(statistics.facilityExpense).toMatchObject({
            targetAmount: 20175,
            collectedAmount: 5000,
            remainingAmount: 15175,
            progressPercentage: 25,
            isFullyCollected: false,
            operationsCount: 2,
        });
    });

    it("skips restricted resources for members without read permissions", async () => {
        const models = createEmptyModels();
        const service = createService(models);

        const statistics = await service.getStatistics(coffeeShopId, dateRange, {
            isOwnerOrAdmin: false,
            permissions: [],
        });

        expect(models.aggregateOwnerWithdrawals).not.toHaveBeenCalled();
        expect(models.aggregateFacilityExpenses).not.toHaveBeenCalled();
        expect(models.getUsdToUahRate).not.toHaveBeenCalled();
        expect(statistics).not.toHaveProperty("ownerWithdrawals");
        expect(statistics).not.toHaveProperty("facilityExpense");
        expect(statistics).not.toHaveProperty("inventoryAuditTotals");
        expect(statistics.expensesBreakdown).toBeDefined();
    });

    it("returns restricted resources when member has explicit read permissions", async () => {
        const models = createEmptyModels();
        const service = createService(models);

        const statistics = await service.getStatistics(coffeeShopId, dateRange, {
            isOwnerOrAdmin: false,
            permissions: ["ownerWithdrawals:read", "facilityExpenses:read", "inventoryAudits:read"],
        });

        expect(models.aggregateOwnerWithdrawals).toHaveBeenCalledTimes(2);
        expect(models.aggregateFacilityExpenses).toHaveBeenCalledTimes(1);
        expect(models.getUsdToUahRate).toHaveBeenCalledTimes(1);
        expect(statistics).toHaveProperty("ownerWithdrawals");
        expect(statistics).toHaveProperty("facilityExpense");
        expect(statistics).toHaveProperty("inventoryAuditTotals");
    });
});

function createService(models: StatisticsModels) {
    return new StatisticsService(
        models.dailyReportModel,
        models.expenseReportModel,
        models.inventoryAuditModel,
        models.ownerWithdrawalModel,
        models.facilityExpenseModel,
        models.exchangeRateService,
    );
}

function createLeanQuery<T>(result: T): LeanQueryMock {
    const query: LeanQueryMock = {
        select: jest.fn(),
        populate: jest.fn(),
        lean: jest.fn(),
        exec: jest.fn().mockResolvedValue(result),
    };
    query.select.mockReturnValue(query);
    query.populate.mockReturnValue(query);
    query.lean.mockReturnValue(query);

    return query;
}

function createEmptyModels() {
    const aggregateOwnerWithdrawals = jest.fn().mockResolvedValue([]);
    const aggregateFacilityExpenses = jest.fn().mockResolvedValue([]);
    const getUsdToUahRate = jest.fn().mockResolvedValue({ rate: 40, updatedAt: new Date() });
    const models: StatisticsModels = {
        dailyReportModel: {
            find: jest.fn(() => createLeanQuery([])),
        } as unknown as Model<DailyReportDocument>,
        expenseReportModel: {
            find: jest.fn(() => createLeanQuery([])),
        } as unknown as Model<ExpenseReportDocument>,
        inventoryAuditModel: {
            find: jest.fn(() => createLeanQuery([])),
        } as unknown as Model<InventoryAuditDocument>,
        ownerWithdrawalModel: {
            aggregate: aggregateOwnerWithdrawals,
        } as unknown as Model<OwnerWithdrawalDocument>,
        facilityExpenseModel: {
            aggregate: aggregateFacilityExpenses,
        } as unknown as Model<FacilityExpenseDocument>,
        exchangeRateService: { getUsdToUahRate } as unknown as ExchangeRateService,
    };

    return {
        ...models,
        aggregateOwnerWithdrawals,
        aggregateFacilityExpenses,
        getUsdToUahRate,
    };
}

function createDailyReport(overrides: Record<string, unknown>) {
    return {
        date: new Date("2026-01-01T00:00:00.000Z"),
        employee: { _id: new Types.ObjectId("64b7f0c2a1b2c3d4e5f60719"), name: "Employee" },
        cashRevenue: 0,
        terminalRevenue: 0,
        costOfGoods: 0,
        productWriteOffs: 0,
        acquiringFee: 0,
        totalRevenue: 0,
        netProfit: 0,
        employeeBonus: 0,
        employeeTotalSalary: 0,
        cashPercent: 0,
        terminalPercent: 0,
        costPercent: 0,
        writeOffPercent: 0,
        salaryPercent: 0,
        ...overrides,
    };
}
