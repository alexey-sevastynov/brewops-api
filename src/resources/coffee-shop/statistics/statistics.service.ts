import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types, type FilterQuery } from "mongoose";
import { getStartOfDay, getEndOfDay, getStartOfMonth, formatMonthLabel } from "../../../common/lib/date";
import { percent, round } from "../../../common/lib/math";
import { DailyReport, DailyReportDocument } from "../daily-report/daily-report-schema";
import { expenseReportTypes } from "../expense-report/enums/expense-report-type";
import { ExpenseReport, ExpenseReportDocument } from "../expense-report/expense-report-schema";
import { InventoryAudit, InventoryAuditDocument } from "../inventory-audit/inventory-audit-schema";
import { OwnerWithdrawal, OwnerWithdrawalDocument } from "../owner-withdrawal/owner-withdrawal-schema";
import { GetStatisticsDto } from "./dto/get-statistics.dto";
import { EmployeeStats } from "./types/employee-stats";
import { InventoryAuditBreakdownItem } from "./types/inventory-audit-breakdown-item";
import { InventoryAuditTotals } from "./types/inventory-audit-totals";
import { CoffeeShopStatistics } from "./types/statistic-coffee-shop";
import { StatisticsHighlights, MetricHighlight } from "./types/statistics-highlights";
import { StatisticsPercentages } from "./types/statistics-percentages";
import { ExpensesBreakdown } from "./types/expenses-breakdown";
import { ExpenseBreakdownItem } from "./types/expense-breakdown-item";
import { InventoryAuditType } from "./types/inventory-audit-type";
import { inventoryAuditTypes } from "./constants/inventory-audit-types";
import { ExchangeRateResult, ExchangeRateService } from "./services/exchange-rate.service";
import { OwnerWithdrawalSummary } from "./types/owner-withdrawal-summary";
import { FacilityExpense, FacilityExpenseDocument } from "../facility-expense/facility-expense-schema";
import { FacilityExpenseSummary } from "../facility-expense/facility-expense-summary";
import {
    calculateInventoryAuditApportioned,
    calculateMonthlyExpenseApportioned,
} from "./utils/profit-adjustments";
import { resourceNames, type ResourceName } from "../../../common/constants/resource-names";
import { permissionActions } from "../../../common/enums/permission-action";
import { hasResourcePermission } from "../../../common/utils/permissions";

export interface StatisticsAccessContext {
    isOwnerOrAdmin: boolean;
    permissions: string[];
}

interface VisibleStatisticsResources {
    expenseReports: boolean;
    inventoryAudits: boolean;
    ownerWithdrawals: boolean;
    facilityExpenses: boolean;
}

interface AggregatedTotals {
    totalAmount: number;
    count: number;
}

type DailyExpenseSource = Pick<ExpenseReport, "title" | "description" | "amount">;
type MonthlyExpenseSource = Pick<ExpenseReport, "title" | "description" | "amount" | "validFrom" | "validTo">;
type InventoryAuditSource = Pick<
    InventoryAudit,
    "title" | "description" | "shortageAmount" | "surplusAmount" | "validFrom" | "validTo"
>;

interface ApportionedMonthlyExpense {
    expense: MonthlyExpenseSource;
    amount: number;
    activeDays: number;
}

interface ApportionedInventoryAudit {
    audit: InventoryAuditSource;
    shortageAmount: number;
    surplusAmount: number;
    overlapDays: number;
}

const dailyReportStatisticsFields = [
    "date",
    "cashRevenue",
    "terminalRevenue",
    "employee",
    "costOfGoods",
    "productWriteOffs",
    "employeeBonus",
    "employeeTotalSalary",
    "acquiringFee",
    "totalRevenue",
    "netProfit",
    "salaryPercent",
    "costPercent",
    "writeOffPercent",
    "cashPercent",
    "terminalPercent",
    "totalChecks",
    "averageCheck",
    "totalItemsSold",
    "itemsPerCheck",
    "kavappSales.summary",
].join(" ");

@Injectable()
export class StatisticsService {
    constructor(
        @InjectModel(DailyReport.name)
        private readonly dailyReportModel: Model<DailyReportDocument>,
        @InjectModel(ExpenseReport.name)
        private readonly expenseReportModel: Model<ExpenseReportDocument>,
        @InjectModel(InventoryAudit.name)
        private readonly inventoryAuditModel: Model<InventoryAuditDocument>,
        @InjectModel(OwnerWithdrawal.name)
        private readonly ownerWithdrawalModel: Model<OwnerWithdrawalDocument>,
        @InjectModel(FacilityExpense.name)
        private readonly facilityExpenseModel: Model<FacilityExpenseDocument>,
        private readonly exchangeRateService: ExchangeRateService,
    ) {}

    async getStatistics(
        coffeeShopId: string,
        dateRange: GetStatisticsDto,
        access: StatisticsAccessContext = { isOwnerOrAdmin: true, permissions: [] },
    ) {
        const visibleResources = this.resolveVisibleResources(access);
        const startOfDay = getStartOfDay(dateRange.from);
        const endOfDay = getEndOfDay(dateRange.to);
        const [
            dailyReports,
            dailyExpenses,
            monthlyExpenses,
            inventoryAudits,
            selectedPeriodWithdrawalTotals,
            allTimeWithdrawalTotals,
            exchangeRateInfo,
            facilityExpenseSummary,
        ] = await Promise.all([
            this.getDailyReports(coffeeShopId, startOfDay, endOfDay),
            this.getDailyExpenses(coffeeShopId, startOfDay, endOfDay),
            this.getMonthlyExpenses(coffeeShopId, startOfDay, endOfDay),
            this.getInventoryAudits(coffeeShopId, startOfDay, endOfDay),
            visibleResources.ownerWithdrawals
                ? this.getOwnerWithdrawalTotals(coffeeShopId, { $gte: startOfDay, $lte: endOfDay })
                : undefined,
            visibleResources.ownerWithdrawals ? this.getOwnerWithdrawalTotals(coffeeShopId) : undefined,
            visibleResources.ownerWithdrawals ? this.exchangeRateService.getUsdToUahRate() : undefined,
            visibleResources.facilityExpenses
                ? this.getFacilityExpenseSummary(coffeeShopId, startOfDay)
                : undefined,
        ]);

        const coffeeShopStatistics = this.createCoffeeShopStatistics(
            startOfDay,
            endOfDay,
            dailyReports,
            dailyExpenses,
            monthlyExpenses,
            inventoryAudits,
            selectedPeriodWithdrawalTotals,
            allTimeWithdrawalTotals,
            visibleResources,
            exchangeRateInfo,
            facilityExpenseSummary,
        );

        return coffeeShopStatistics;
    }

    private resolveVisibleResources(access: StatisticsAccessContext): VisibleStatisticsResources {
        const canRead = (resource: ResourceName) =>
            hasResourcePermission(
                access.permissions,
                resource,
                permissionActions.read,
                access.isOwnerOrAdmin,
            );

        return {
            expenseReports: canRead(resourceNames.expenseReports),
            inventoryAudits: canRead(resourceNames.inventoryAudits),
            ownerWithdrawals: canRead(resourceNames.ownerWithdrawals),
            facilityExpenses: canRead(resourceNames.facilityExpenses),
        };
    }

    private async getDailyReports(coffeeShopId: string, startOfDay: Date, endOfDay: Date) {
        const dailyReports = await this.dailyReportModel
            .find({ coffeeShopId, date: { $gte: startOfDay, $lte: endOfDay } })
            .select(dailyReportStatisticsFields)
            .populate({ path: "employee", select: "name" })
            .lean<DailyReport[]>()
            .exec();

        return dailyReports;
    }

    private async getDailyExpenses(coffeeShopId: string, startOfDay: Date, endOfDay: Date) {
        const dailyExpenses = await this.expenseReportModel
            .find({
                coffeeShopId,
                type: expenseReportTypes.daily,
                date: { $gte: startOfDay, $lte: endOfDay },
            })
            .select("title description amount")
            .lean<DailyExpenseSource[]>()
            .exec();

        return dailyExpenses;
    }

    private async getMonthlyExpenses(coffeeShopId: string, startOfDay: Date, endOfDay: Date) {
        const monthlyExpenses = await this.expenseReportModel
            .find({
                coffeeShopId,
                type: expenseReportTypes.monthly,
                validFrom: { $lte: endOfDay },
                $or: [{ validTo: { $exists: false } }, { validTo: null }, { validTo: { $gte: startOfDay } }],
            })
            .select("title description amount validFrom validTo")
            .lean<MonthlyExpenseSource[]>()
            .exec();

        return monthlyExpenses;
    }

    private async getInventoryAudits(coffeeShopId: string, startOfDay: Date, endOfDay: Date) {
        const inventoryAudits = await this.inventoryAuditModel
            .find({
                coffeeShopId,
                validFrom: { $lte: endOfDay },
                validTo: { $gte: startOfDay },
            })
            .select("title description shortageAmount surplusAmount validFrom validTo")
            .lean<InventoryAuditSource[]>()
            .exec();

        return inventoryAudits;
    }

    private async getOwnerWithdrawalTotals(
        coffeeShopId: string,
        withdrawalDate?: { $gte: Date; $lte: Date },
    ): Promise<AggregatedTotals> {
        const match: FilterQuery<OwnerWithdrawal> = {
            coffeeShopId: new Types.ObjectId(coffeeShopId),
            ...(withdrawalDate ? { withdrawalDate } : {}),
        };
        const [aggregatedTotals] = await this.ownerWithdrawalModel.aggregate<AggregatedTotals>([
            { $match: match },
            {
                $group: {
                    _id: null,
                    totalAmount: { $sum: { $ifNull: ["$amount", 0] } },
                    count: { $sum: 1 },
                },
            },
        ]);

        return {
            totalAmount: aggregatedTotals?.totalAmount ?? 0,
            count: aggregatedTotals?.count ?? 0,
        };
    }

    private createStatisticsPercentages(
        totalRevenue: number,
        totalEmployeesSalary: number,
        costOfGoods: number,
        productWriteOffs: number,
        inventoryShortageAmount: number,
        inventorySurplusAmount: number,
        cashRevenue: number,
        terminalRevenue: number,
        acquiringFee: number,
        includeInventoryAudits: boolean,
    ) {
        const inventoryNetAdjustmentAmount = inventorySurplusAmount - inventoryShortageAmount;

        const statisticsPercentages: StatisticsPercentages = {
            salaryPercent: percent(totalEmployeesSalary, totalRevenue),
            costPercent: percent(costOfGoods, totalRevenue),
            writeOffPercent: percent(productWriteOffs, totalRevenue),
            ...(includeInventoryAudits && {
                inventoryShortagePercent: percent(inventoryShortageAmount, totalRevenue),
                inventorySurplusPercent: percent(inventorySurplusAmount, totalRevenue),
                inventoryNetAdjustmentPercent: percent(inventoryNetAdjustmentAmount, totalRevenue),
            }),
            cashPercent: percent(cashRevenue, totalRevenue),
            terminalPercent: percent(terminalRevenue, totalRevenue),
            acquiringPercent: percent(acquiringFee, totalRevenue),
        };

        return statisticsPercentages;
    }

    private createExpensesBreakdown(
        dailyExpenses: DailyExpenseSource[],
        apportionedMonthlyExpenses: ApportionedMonthlyExpense[],
        totalDailyExpensesAmount: number,
        totalMonthlyExpensesAmount: number,
    ) {
        const dailyExpenseItems = this.buildDailyExpenseItems(dailyExpenses);
        const monthlyExpenseItems = this.buildMonthlyExpenseItems(apportionedMonthlyExpenses);

        const expensesBreakdown: ExpensesBreakdown = {
            dailyExpenses: {
                totalAmount: round(totalDailyExpensesAmount),
                expenseItems: dailyExpenseItems,
            },
            monthlyExpenses: {
                totalAmount: round(totalMonthlyExpensesAmount),
                expenseItems: monthlyExpenseItems,
            },
        };

        return expensesBreakdown;
    }

    private async getFacilityExpenseSummary(coffeeShopId: string, startOfDay: Date) {
        const period = getStartOfMonth(startOfDay);
        const [aggregatedTotals] = await this.facilityExpenseModel.aggregate<AggregatedTotals>([
            { $match: { coffeeShopId: new Types.ObjectId(coffeeShopId), period } },
            {
                $group: {
                    _id: null,
                    totalAmount: { $sum: { $ifNull: ["$amount", 0] } },
                    count: { $sum: 1 },
                },
            },
        ]);

        const targetAmount = 20175;
        const collectedAmount = aggregatedTotals?.totalAmount ?? 0;
        const operationsCount = aggregatedTotals?.count ?? 0;

        const progressPercentage = Math.min(100, percent(collectedAmount, targetAmount, 0));
        const isFullyCollected = collectedAmount >= targetAmount;
        const remainingAmount = Math.max(0, targetAmount - collectedAmount);
        const monthLabel = formatMonthLabel(period);

        const facilityExpenseSummary: FacilityExpenseSummary = {
            targetAmount,
            collectedAmount,
            remainingAmount,
            progressPercentage,
            isFullyCollected,
            operationsCount,
            monthLabel,
            period,
        };

        return facilityExpenseSummary;
    }

    private buildDailyExpenseItems(dailyExpenses: DailyExpenseSource[]): ExpenseBreakdownItem[] {
        const grouped = new Map<
            string,
            { title: string; description?: string; amount: number; count: number }
        >();

        for (const expense of dailyExpenses) {
            const key = `${expense.title}\0${expense.description ?? ""}`;
            const existing = grouped.get(key);

            if (existing) {
                existing.amount += expense.amount;
                existing.count += 1;
            } else {
                grouped.set(key, {
                    title: expense.title,
                    description: expense.description,
                    amount: expense.amount,
                    count: 1,
                });
            }
        }

        return Array.from(grouped.values()).map((item) => ({
            title: item.title,
            amount: round(item.amount),
            description: item.description,
            type: expenseReportTypes.daily,
            count: item.count,
        }));
    }

    private buildMonthlyExpenseItems(
        apportionedMonthlyExpenses: ApportionedMonthlyExpense[],
    ): ExpenseBreakdownItem[] {
        return apportionedMonthlyExpenses.map(({ expense, amount, activeDays }) => ({
            title: expense.title,
            amount: round(amount),
            description: expense.description,
            type: expenseReportTypes.monthly,
            count: activeDays,
        }));
    }

    private aggregateDailyReports(dailyReports: DailyReport[]) {
        let totalRevenue = 0;
        let cashRevenue = 0;
        let terminalRevenue = 0;
        let costOfGoods = 0;
        let productWriteOffs = 0;
        let acquiringFee = 0;
        let netProfit = 0;

        const employeeStats: Record<string, EmployeeStats> = {};
        const employeeKavappStats: Record<
            string,
            {
                kavappShifts: number;
                totalChecks: number;
                kavappRevenue: number;
                totalItemsSold: number;
            }
        > = {};

        for (const report of dailyReports) {
            totalRevenue += report.totalRevenue ?? 0;
            cashRevenue += report.cashRevenue ?? 0;
            terminalRevenue += report.terminalRevenue ?? 0;
            costOfGoods += report.costOfGoods ?? 0;
            productWriteOffs += report.productWriteOffs ?? 0;
            acquiringFee += report.acquiringFee ?? 0;
            netProfit += report.netProfit ?? 0;

            const employee = report.employee;
            const employeeId = employee._id.toString();

            if (!employeeStats[employeeId]) {
                employeeStats[employeeId] = {
                    name: employee.name,
                    shifts: 0,
                    basicSalary: 0,
                    bonuses: 0,
                    totalSalary: 0,
                    averageRevenuePerShift: 0,
                    averageCashRevenuePercent: 0,
                    averageTerminalRevenuePercent: 0,
                    averageNetProfit: 0,
                    averageCostPercent: 0,
                    averageWriteOffPercent: 0,
                    averageSalaryPercent: 0,
                };
            }

            employeeStats[employeeId].shifts += 1;
            employeeStats[employeeId].bonuses += report.employeeBonus || 0;
            employeeStats[employeeId].totalSalary += report.employeeTotalSalary || 0;
            employeeStats[employeeId].basicSalary +=
                (report.employeeTotalSalary || 0) - (report.employeeBonus || 0);
            employeeStats[employeeId].averageRevenuePerShift += report.totalRevenue ?? 0;
            employeeStats[employeeId].averageCashRevenuePercent += report.cashPercent ?? 0;
            employeeStats[employeeId].averageTerminalRevenuePercent += report.terminalPercent ?? 0;
            employeeStats[employeeId].averageNetProfit += report.netProfit ?? 0;
            employeeStats[employeeId].averageCostPercent += report.costPercent ?? 0;
            employeeStats[employeeId].averageWriteOffPercent += report.writeOffPercent ?? 0;
            employeeStats[employeeId].averageSalaryPercent += report.salaryPercent ?? 0;

            const kavappSalesMetrics = this.getKavappSalesMetrics(report);

            if (kavappSalesMetrics) {
                if (!employeeKavappStats[employeeId]) {
                    employeeKavappStats[employeeId] = {
                        kavappShifts: 0,
                        totalChecks: 0,
                        kavappRevenue: 0,
                        totalItemsSold: 0,
                    };
                }
                employeeKavappStats[employeeId].kavappShifts += 1;
                employeeKavappStats[employeeId].totalChecks += kavappSalesMetrics.totalChecks;
                employeeKavappStats[employeeId].kavappRevenue += kavappSalesMetrics.totalRevenue;
                employeeKavappStats[employeeId].totalItemsSold += kavappSalesMetrics.totalItemsSold;
            }
        }

        for (const [employeeId, stats] of Object.entries(employeeStats)) {
            if (stats.shifts > 0) {
                stats.averageRevenuePerShift = round(stats.averageRevenuePerShift / stats.shifts);
                stats.averageCashRevenuePercent = round(stats.averageCashRevenuePercent / stats.shifts);
                stats.averageTerminalRevenuePercent = round(
                    stats.averageTerminalRevenuePercent / stats.shifts,
                );
                stats.averageNetProfit = round(stats.averageNetProfit / stats.shifts);
                stats.averageCostPercent = round(stats.averageCostPercent / stats.shifts);
                stats.averageWriteOffPercent = round(stats.averageWriteOffPercent / stats.shifts);
                stats.averageSalaryPercent = round(stats.averageSalaryPercent / stats.shifts);
            }

            const kavapp = employeeKavappStats[employeeId];
            if (kavapp && kavapp.kavappShifts > 0) {
                stats.averageChecksPerShift = round(kavapp.totalChecks / kavapp.kavappShifts);
                stats.averageCheck =
                    kavapp.totalChecks > 0 ? round(kavapp.kavappRevenue / kavapp.totalChecks) : 0;
                stats.averageItemsSoldPerShift = round(kavapp.totalItemsSold / kavapp.kavappShifts);
                stats.averageItemsPerCheck =
                    kavapp.totalChecks > 0 ? round(kavapp.totalItemsSold / kavapp.totalChecks) : 0;
            }
        }

        return {
            totalRevenue,
            cashRevenue,
            terminalRevenue,
            costOfGoods,
            productWriteOffs,
            acquiringFee,
            netProfit,
            employeeStats,
        };
    }

    private apportionMonthlyExpenses(
        startOfDay: Date,
        endOfDay: Date,
        monthlyExpenses: MonthlyExpenseSource[],
    ): ApportionedMonthlyExpense[] {
        return monthlyExpenses.map((expense) => ({
            expense,
            ...calculateMonthlyExpenseApportioned(startOfDay, endOfDay, expense),
        }));
    }

    private apportionInventoryAudits(
        startOfDay: Date,
        endOfDay: Date,
        inventoryAudits: InventoryAuditSource[],
    ): ApportionedInventoryAudit[] {
        return inventoryAudits.map((audit) => ({
            audit,
            ...calculateInventoryAuditApportioned(startOfDay, endOfDay, audit),
        }));
    }

    private createInventoryAuditTotals(apportionedAudits: ApportionedInventoryAudit[]): InventoryAuditTotals {
        let totalShortageAmount = 0;
        let totalSurplusAmount = 0;

        for (const apportionedAudit of apportionedAudits) {
            totalShortageAmount += apportionedAudit.shortageAmount;
            totalSurplusAmount += apportionedAudit.surplusAmount;
        }

        const inventoryAuditTotals: InventoryAuditTotals = {
            shortage: {
                totalAmount: round(totalShortageAmount),
                items: this.buildInventoryAuditItems(apportionedAudits, inventoryAuditTypes.shortage),
            },
            surplus: {
                totalAmount: round(totalSurplusAmount),
                items: this.buildInventoryAuditItems(apportionedAudits, inventoryAuditTypes.surplus),
            },
            inventoryAuditAdjustmentAmount: round(totalSurplusAmount - totalShortageAmount),
        };

        return inventoryAuditTotals;
    }

    private buildInventoryAuditItems(
        apportionedAudits: ApportionedInventoryAudit[],
        type: InventoryAuditType,
    ): InventoryAuditBreakdownItem[] {
        const inventoryAuditBreakdownItems: InventoryAuditBreakdownItem[] = [];

        for (const { audit, shortageAmount, surplusAmount, overlapDays } of apportionedAudits) {
            const periodAmount = type === inventoryAuditTypes.shortage ? shortageAmount : surplusAmount;

            if (periodAmount <= 0 || overlapDays <= 0) continue;

            inventoryAuditBreakdownItems.push({
                productTitle: audit.title,
                periodAmount: round(periodAmount),
                description: audit.description,
                activeDays: overlapDays,
            });
        }

        return inventoryAuditBreakdownItems;
    }

    private createOwnerWithdrawalSummary(
        selectedPeriodTotals: AggregatedTotals,
        allTimeTotals: AggregatedTotals,
        exchangeRateInfo: ExchangeRateResult,
    ) {
        const rate = exchangeRateInfo.rate;
        const selectedPeriodRoundedUah = round(selectedPeriodTotals.totalAmount);
        const selectedPeriodRoundedUsd = rate > 0 ? round(selectedPeriodTotals.totalAmount / rate) : 0;
        const allTimeRoundedUah = round(allTimeTotals.totalAmount);
        const allTimeRoundedUsd = rate > 0 ? round(allTimeTotals.totalAmount / rate) : 0;

        const ownerWithdrawalSummary: OwnerWithdrawalSummary = {
            selectedPeriod: {
                totalAmountUah: selectedPeriodRoundedUah,
                totalAmountUsd: selectedPeriodRoundedUsd,
                count: selectedPeriodTotals.count,
            },
            allTime: {
                totalAmountUah: allTimeRoundedUah,
                totalAmountUsd: allTimeRoundedUsd,
                count: allTimeTotals.count,
            },
            exchangeRate: round(rate, 2),
            rateUpdatedAt: exchangeRateInfo.updatedAt,
        };

        return ownerWithdrawalSummary;
    }

    private calculateStatisticsHighlights(dailyReports: DailyReport[]) {
        if (!dailyReports || dailyReports.length <= 1) return undefined;

        const kavappReports = dailyReports.filter((report) => this.hasKavappSalesMetrics(report));
        const hasKavapp = kavappReports.length > 1;

        const statisticsHighlights: StatisticsHighlights = {
            revenue: this.findMetricHighlight(dailyReports, (report) => report.totalRevenue ?? 0),
            netProfit: this.findMetricHighlight(dailyReports, (report) => report.netProfit ?? 0),
            costPercent: this.findMetricHighlight(dailyReports, (report) => report.costPercent ?? 0),
            writeOffPercent: this.findMetricHighlight(dailyReports, (report) => report.writeOffPercent ?? 0),
            cashRevenue: this.findMetricHighlight(dailyReports, (report) => report.cashRevenue ?? 0),
            terminalRevenue: this.findMetricHighlight(dailyReports, (report) => report.terminalRevenue ?? 0),
            ...(hasKavapp && {
                checksCount: this.findMetricHighlight(
                    kavappReports,
                    (report) => this.getKavappSalesMetrics(report)?.totalChecks ?? 0,
                ),
                averageCheck: this.findMetricHighlight(
                    kavappReports,
                    (report) => this.getKavappSalesMetrics(report)?.averageCheck ?? 0,
                ),
                itemsSold: this.findMetricHighlight(
                    kavappReports,
                    (report) => this.getKavappSalesMetrics(report)?.totalItemsSold ?? 0,
                ),
                itemsPerCheck: this.findMetricHighlight(
                    kavappReports,
                    (report) => this.getKavappSalesMetrics(report)?.itemsPerCheck ?? 0,
                ),
            }),
        };

        return statisticsHighlights;
    }

    private hasKavappSalesMetrics(report: DailyReport) {
        return report.totalChecks !== undefined || report.kavappSales?.summary !== undefined;
    }

    private getKavappSalesMetrics(report: DailyReport) {
        const kavappSalesSummary = report.kavappSales?.summary;

        if (report.totalChecks === undefined && !kavappSalesSummary) {
            return undefined;
        }

        const totalChecks = report.totalChecks ?? kavappSalesSummary?.totalChecks ?? 0;
        const averageCheck = report.averageCheck ?? kavappSalesSummary?.averageCheck ?? 0;
        const totalItemsSold = report.totalItemsSold ?? kavappSalesSummary?.totalItemsSold ?? 0;
        const itemsPerCheck =
            report.itemsPerCheck ?? (totalChecks > 0 ? round(totalItemsSold / totalChecks) : 0);

        return {
            totalChecks,
            averageCheck,
            totalItemsSold,
            totalRevenue: kavappSalesSummary?.totalRevenue ?? 0,
            itemsPerCheck,
        };
    }

    private findMetricHighlight(reports: DailyReport[], getValue: (report: DailyReport) => number) {
        let maxReport = reports[0];
        let minReport = reports[0];
        let maxValue = getValue(reports[0]);
        let minValue = getValue(reports[0]);

        for (const report of reports) {
            const value = getValue(report);

            if (value > maxValue) {
                maxValue = value;
                maxReport = report;
            }

            if (value < minValue) {
                minValue = value;
                minReport = report;
            }
        }

        const metricHighlight: MetricHighlight = {
            max: {
                date: maxReport.date,
                value: round(maxValue),
                employeeName: maxReport.employee.name,
            },
            min: {
                date: minReport.date,
                value: round(minValue),
                employeeName: minReport.employee.name,
            },
        };

        return metricHighlight;
    }

    private createCoffeeShopStatistics(
        startOfDay: Date,
        endOfDay: Date,
        dailyReports: DailyReport[],
        dailyExpenses: DailyExpenseSource[],
        monthlyExpenses: MonthlyExpenseSource[],
        inventoryAudits: InventoryAuditSource[],
        selectedPeriodWithdrawalTotals: AggregatedTotals | undefined,
        allTimeWithdrawalTotals: AggregatedTotals | undefined,
        visibleResources: VisibleStatisticsResources,
        exchangeRateInfo?: ExchangeRateResult,
        facilityExpenseSummary?: FacilityExpenseSummary,
    ) {
        const aggregatedDaily = this.aggregateDailyReports(dailyReports);
        const totalDailyExpensesAmount = dailyExpenses.reduce((sum, expense) => sum + expense.amount, 0);
        const apportionedMonthlyExpenses = this.apportionMonthlyExpenses(
            startOfDay,
            endOfDay,
            monthlyExpenses,
        );
        const totalMonthlyExpensesAmount = apportionedMonthlyExpenses.reduce(
            (sum, item) => sum + item.amount,
            0,
        );
        const apportionedInventoryAudits = this.apportionInventoryAudits(
            startOfDay,
            endOfDay,
            inventoryAudits,
        );
        const inventoryAuditTotals = this.createInventoryAuditTotals(apportionedInventoryAudits);

        const totalExpensesAmount = totalDailyExpensesAmount + totalMonthlyExpensesAmount;

        const dayMs = 24 * 60 * 60 * 1000;
        const timeDiff = endOfDay.getTime() - startOfDay.getTime() + 1;
        const totalDays = Math.ceil(timeDiff / dayMs);

        const totalShifts = Object.values(aggregatedDaily.employeeStats).reduce(
            (sum, emp) => sum + emp.shifts,
            0,
        );
        const totalEmployeesSalary = Object.values(aggregatedDaily.employeeStats).reduce(
            (sum, emp) => sum + emp.totalSalary,
            0,
        );

        const ownerWithdrawals =
            visibleResources.ownerWithdrawals &&
            exchangeRateInfo &&
            selectedPeriodWithdrawalTotals &&
            allTimeWithdrawalTotals
                ? this.createOwnerWithdrawalSummary(
                      selectedPeriodWithdrawalTotals,
                      allTimeWithdrawalTotals,
                      exchangeRateInfo,
                  )
                : undefined;

        const coffeeShopStatistics: CoffeeShopStatistics = {
            period: { from: startOfDay, to: endOfDay },
            totalDays,
            totalShifts,
            totalRevenue: round(aggregatedDaily.totalRevenue),
            cashRevenue: round(aggregatedDaily.cashRevenue),
            terminalRevenue: round(aggregatedDaily.terminalRevenue),
            costOfGoods: round(aggregatedDaily.costOfGoods),
            productWriteOffs: round(aggregatedDaily.productWriteOffs),
            acquiringFee: round(aggregatedDaily.acquiringFee),
            totalExpenses: round(totalExpensesAmount),
            ...(visibleResources.inventoryAudits && { inventoryAuditTotals }),
            ...(visibleResources.expenseReports && {
                expensesBreakdown: this.createExpensesBreakdown(
                    dailyExpenses,
                    apportionedMonthlyExpenses,
                    totalDailyExpensesAmount,
                    totalMonthlyExpensesAmount,
                ),
            }),
            netProfit: round(aggregatedDaily.netProfit),
            netProfitAfterExpenses: round(
                aggregatedDaily.netProfit -
                    totalExpensesAmount +
                    inventoryAuditTotals.inventoryAuditAdjustmentAmount,
            ),
            percentages: this.createStatisticsPercentages(
                aggregatedDaily.totalRevenue,
                totalEmployeesSalary,
                aggregatedDaily.costOfGoods,
                aggregatedDaily.productWriteOffs,
                inventoryAuditTotals.shortage.totalAmount,
                inventoryAuditTotals.surplus.totalAmount,
                aggregatedDaily.cashRevenue,
                aggregatedDaily.terminalRevenue,
                aggregatedDaily.acquiringFee,
                visibleResources.inventoryAudits,
            ),
            employees: Object.values(aggregatedDaily.employeeStats),
            ...(ownerWithdrawals && { ownerWithdrawals }),
            ...(visibleResources.facilityExpenses &&
                facilityExpenseSummary && {
                    facilityExpense: facilityExpenseSummary,
                }),
            highlights: this.calculateStatisticsHighlights(dailyReports),
        };

        return coffeeShopStatistics;
    }
}
