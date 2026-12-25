import { type KavappDailySalesAnalytics } from "../../../integrations/kavapp/types/sales/kavapp-sales-analytics.types";
import { type DailyReport } from "./daily-report-schema";
import { formatDailyReportMessage } from "./daily-report-telegram";

describe("formatDailyReportMessage", () => {
    it("escapes markdown characters that come from shift data", async () => {
        const message = await formatDailyReportMessage()(createReport());
        const plainText = message.replace(/\\([_*`[])/g, "");

        expect(message).toContain("Оля\\*");
        expect(message).toContain("Капучино\\_L");
        expect(message).toContain("\\[ранок");
        expect((plainText.match(/\*/g) || []).length % 2).toBe(0);
        expect((plainText.match(/_/g) || []).length % 2).toBe(0);
        expect(plainText).not.toContain("`");
        expect(plainText).not.toContain("[");
    });
});

function createReport(): DailyReport {
    return {
        date: new Date("2026-12-25T10:00:00.000Z"),
        cashRevenue: 100,
        terminalRevenue: 200,
        employee: { name: "Оля*" },
        costOfGoods: 50,
        productWriteOffs: 0,
        totalRevenue: 300,
        kavappSales: {
            summary: {
                totalChecks: 2,
                cancelledChecks: 0,
                totalRevenue: 300,
                averageCheck: 150,
                cashTotal: 100,
                terminalTotal: 200,
                totalItemsSold: 2,
            },
            hourly: {
                hours: [],
                peakRevenueHour: null,
                peakChecksHour: null,
                slowestHour: null,
                peakRevenueHours: [],
                peakChecksHours: [],
                peakSalesHours: [],
                slowestHours: [],
            },
            discounts: {
                checksWithDiscount: 1,
                discountPercentOfChecks: 50,
                totalDiscountItems: 1,
                totalDiscountAmount: 10,
                byDiscountId: [
                    {
                        id: "1",
                        name: "[ранок] кава",
                        checksCount: 1,
                        itemsCount: 1,
                        discountAmount: 10,
                    },
                ],
            },
            products: {
                topByCount: [],
                topByRevenue: [],
                allSoldProducts: [
                    {
                        name: "Капучино_L",
                        count: 2,
                        totalPrice: 200,
                        percent: 100,
                        avgPrice: 100,
                    },
                ],
                categories: [],
                totalUniqueItems: 1,
            },
            cashiers: [],
        } as KavappDailySalesAnalytics,
    } as DailyReport;
}
