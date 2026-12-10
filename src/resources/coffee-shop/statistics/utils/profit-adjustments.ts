export interface MonthlyExpenseInput {
    amount: number;
    validFrom?: Date;
    validTo?: Date;
}

export interface InventoryAuditInput {
    shortageAmount: number;
    surplusAmount: number;
    validFrom: Date;
    validTo: Date;
}

const dayMs = 24 * 60 * 60 * 1000;

export function calculateMonthlyExpenseApportioned(
    startOfDay: Date,
    endOfDay: Date,
    expense: MonthlyExpenseInput,
) {
    if (!expense.validFrom) {
        return { amount: 0, activeDays: 0 };
    }

    const startTs = startOfDay.getTime();
    const endTs = endOfDay.getTime();
    let amount = 0;
    let activeDays = 0;

    const activeFrom = new Date(expense.validFrom);
    activeFrom.setHours(0, 0, 0, 0);

    let activeTo: Date | null = null;
    if (expense.validTo) {
        activeTo = new Date(expense.validTo);
        activeTo.setHours(23, 59, 59, 999);
    }

    for (let ts = startTs; ts <= endTs; ts += dayMs) {
        const d = new Date(ts);
        const year = d.getFullYear();
        const month = d.getMonth();
        const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();
        const tsDate = d.getTime();

        if (tsDate >= activeFrom.getTime() && (!activeTo || tsDate <= activeTo.getTime())) {
            amount += expense.amount / daysInCurrentMonth;
            activeDays += 1;
        }
    }

    return { amount, activeDays };
}

export function calculateInventoryAuditApportioned(
    startOfDay: Date,
    endOfDay: Date,
    audit: InventoryAuditInput,
) {
    const activeFrom = new Date(audit.validFrom);
    activeFrom.setHours(0, 0, 0, 0);

    const activeTo = new Date(audit.validTo);
    activeTo.setHours(23, 59, 59, 999);

    const overlapStart = new Date(Math.max(startOfDay.getTime(), activeFrom.getTime()));
    const overlapEnd = new Date(Math.min(endOfDay.getTime(), activeTo.getTime()));

    if (overlapStart > overlapEnd) {
        return { shortageAmount: 0, surplusAmount: 0, overlapDays: 0 };
    }

    const totalPeriodDays = Math.ceil((activeTo.getTime() - activeFrom.getTime() + 1) / dayMs);
    const overlapDays = Math.ceil((overlapEnd.getTime() - overlapStart.getTime() + 1) / dayMs);

    const shortageAmount = (audit.shortageAmount / totalPeriodDays) * overlapDays;
    const surplusAmount = (audit.surplusAmount / totalPeriodDays) * overlapDays;

    return { shortageAmount, surplusAmount, overlapDays };
}
