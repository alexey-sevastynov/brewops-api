export const resourceNames = {
    dailyReports: "dailyReports",
    employees: "employees",
    expenseReports: "expenseReports",
    facilityExpenses: "facilityExpenses",
    inventoryAudits: "inventoryAudits",
    ownerWithdrawals: "ownerWithdrawals",
    kavapp: "kavapp",
    privat24: "privat24",
    statistics: "statistics",
    aiAnalysis: "aiAnalysis",
} as const;

export type ResourceName = (typeof resourceNames)[keyof typeof resourceNames];

export const mandatoryReadResources: readonly ResourceName[] = [
    resourceNames.statistics,
    resourceNames.employees,
    resourceNames.dailyReports,
    resourceNames.expenseReports,
];
