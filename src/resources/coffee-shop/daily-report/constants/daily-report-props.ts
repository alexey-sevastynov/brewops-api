import { nameOf } from "../../../../common/utils/name-of";
import { type DailyReport } from "../daily-report-schema";

export const dailyReportProps: Record<keyof DailyReport, string> = {
    coffeeShopId: nameOf<DailyReport>("coffeeShopId"),
    date: nameOf<DailyReport>("date"),
    cashRevenue: nameOf<DailyReport>("cashRevenue"),
    terminalRevenue: nameOf<DailyReport>("terminalRevenue"),
    employee: nameOf<DailyReport>("employee"),
    costOfGoods: nameOf<DailyReport>("costOfGoods"),
    productWriteOffs: nameOf<DailyReport>("productWriteOffs"),
    employeeBonus: nameOf<DailyReport>("employeeBonus"),
    description: nameOf<DailyReport>("description"),
    employeeTotalSalary: nameOf<DailyReport>("employeeTotalSalary"),
    acquiringFee: nameOf<DailyReport>("acquiringFee"),
    totalRevenue: nameOf<DailyReport>("totalRevenue"),
    netProfit: nameOf<DailyReport>("netProfit"),
    salaryPercent: nameOf<DailyReport>("salaryPercent"),
    costPercent: nameOf<DailyReport>("costPercent"),
    writeOffPercent: nameOf<DailyReport>("writeOffPercent"),
    cashPercent: nameOf<DailyReport>("cashPercent"),
    terminalPercent: nameOf<DailyReport>("terminalPercent"),
    totalChecks: nameOf<DailyReport>("totalChecks"),
    averageCheck: nameOf<DailyReport>("averageCheck"),
    totalItemsSold: nameOf<DailyReport>("totalItemsSold"),
    itemsPerCheck: nameOf<DailyReport>("itemsPerCheck"),
    kavappSales: nameOf<DailyReport>("kavappSales"),
} as const;
