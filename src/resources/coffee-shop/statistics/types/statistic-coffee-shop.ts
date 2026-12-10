import { type DateRange } from "../../../../common/types/date-range/date-range-type";
import { type EmployeeStats } from "./employee-stats";
import { type ExpensesBreakdown } from "./expenses-breakdown";
import { type InventoryAuditTotals } from "./inventory-audit-totals";
import { type StatisticsPercentages } from "./statistics-percentages";
import { type OwnerWithdrawalSummary } from "./owner-withdrawal-summary";
import { type FacilityExpenseSummary } from "../../facility-expense/facility-expense-summary";
import { type StatisticsHighlights } from "./statistics-highlights";

export interface CoffeeShopStatistics {
    period: DateRange;
    totalDays: number;
    totalShifts: number;
    totalRevenue: number;
    cashRevenue: number;
    terminalRevenue: number;
    costOfGoods: number;
    productWriteOffs: number;
    acquiringFee: number;
    totalExpenses: number;
    netProfit: number;
    netProfitAfterExpenses: number;
    percentages: StatisticsPercentages;
    employees: EmployeeStats[];
    inventoryAuditTotals?: InventoryAuditTotals;
    expensesBreakdown?: ExpensesBreakdown;
    ownerWithdrawals?: OwnerWithdrawalSummary;
    facilityExpense?: FacilityExpenseSummary;
    highlights?: StatisticsHighlights;
}
