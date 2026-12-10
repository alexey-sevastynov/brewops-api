import { differenceInCalendarDays, min, startOfDay } from "date-fns";

export interface CoffeeShopStats {
    activeEmployeesCount: number;
    totalEmployeesCount: number;
    workingDaysCount: number;
    reportsCount: number;
    lastReportDate: Date | null;
    totalNetProfit: number | null;
    averageNetProfitPerShift: number | null;
}

export function calculateWorkingDaysCount(
    workStartDate?: Date,
    workEndDate?: Date,
    referenceDate: Date = new Date(),
) {
    if (!workStartDate) {
        return 0;
    }

    const start = new Date(workStartDate);

    if (Number.isNaN(start.getTime())) {
        return 0;
    }

    const normalizedStart = startOfDay(start);
    const normalizedToday = startOfDay(referenceDate);

    if (normalizedStart > normalizedToday) {
        return 0;
    }

    const parsedEnd = workEndDate ? new Date(workEndDate) : null;
    const hasValidEnd = parsedEnd && !Number.isNaN(parsedEnd.getTime());
    const normalizedEnd = hasValidEnd ? min([startOfDay(parsedEnd), normalizedToday]) : normalizedToday;

    if (normalizedEnd < normalizedStart) {
        return 0;
    }

    return differenceInCalendarDays(normalizedEnd, normalizedStart) + 1;
}

export function resolveCoffeeShopIsActive(
    isActive: boolean,
    workEndDate?: Date,
    referenceDate: Date = new Date(),
) {
    if (!isActive) {
        return false;
    }

    if (!workEndDate) {
        return true;
    }

    const parsedEnd = new Date(workEndDate);

    if (Number.isNaN(parsedEnd.getTime())) {
        return true;
    }

    return startOfDay(parsedEnd) > startOfDay(referenceDate);
}

export function parseOptionalDateInput(value?: string): Date | null | undefined {
    if (value === undefined) {
        return undefined;
    }

    if (value.trim() === "") {
        return null;
    }

    const parsedDate = new Date(value);

    return Number.isNaN(parsedDate.getTime()) ? undefined : parsedDate;
}
