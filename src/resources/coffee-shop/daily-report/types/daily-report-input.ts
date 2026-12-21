import { type KavappDailySalesAnalytics } from "../../../../integrations/kavapp/types/sales/kavapp-sales-analytics.types";
import { type CreateDailyReportDto } from "../dto/create-daily-report-dto";

export type DailyReportInput = Pick<
    CreateDailyReportDto,
    "cashRevenue" | "terminalRevenue" | "costOfGoods" | "productWriteOffs" | "employeeBonus"
> & {
    kavappSales?: KavappDailySalesAnalytics;
};
