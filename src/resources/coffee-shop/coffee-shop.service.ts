import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { addDays, startOfDay } from "date-fns";
import mongoose, { Model } from "mongoose";
import { getWorkspacePlanLimits } from "../../common/config/workspace-plan.config";
import { encrypt, isEncrypted } from "../../common/utils/crypto";
import { getEndOfDay, getStartOfDay } from "../../common/lib/date";
import { round } from "../../common/lib/math";
import { errorMessages } from "../../common/constants/error-messages";
import { resourceNames } from "../../common/constants/resource-names";
import { permissionActions } from "../../common/enums/permission-action";
import { hasResourcePermission, withMandatoryReadPermissions } from "../../common/utils/permissions";
import { coffeeShopDataCollectionsToClean } from "../../common/constants/coffee-shop-data-collections";
import { WorkspaceService } from "../workspace/workspace.service";
import { WorkspaceMemberService } from "../workspace-member/workspace-member.service";
import { CoffeeShopAccessService } from "../coffee-shop-access/coffee-shop-access.service";
import { workspaceRoleKeys } from "../workspace-member/enums/workspace-role-key";
import { Employee, type EmployeeDocument } from "./employee/employee-schema";
import { DailyReport, type DailyReportDocument } from "./daily-report/daily-report-schema";
import { ExpenseReport, type ExpenseReportDocument } from "./expense-report/expense-report-schema";
import { expenseReportTypes, type ExpenseReportType } from "./expense-report/enums/expense-report-type";
import { InventoryAudit, type InventoryAuditDocument } from "./inventory-audit/inventory-audit-schema";
import {
    calculateInventoryAuditApportioned,
    calculateMonthlyExpenseApportioned,
} from "./statistics/utils/profit-adjustments";
import { CoffeeShop } from "./coffee-shop-schema";
import { normalizeOptionalIban } from "../../integrations/privat24/utils/privat24-date.utils";
import {
    calculateWorkingDaysCount,
    type CoffeeShopStats,
    parseOptionalDateInput,
    resolveCoffeeShopIsActive,
} from "./coffee-shop-stats";
import { CreateCoffeeShopDto } from "./dto/create-coffee-shop-dto";
import { UpdateCoffeeShopDto } from "./dto/update-coffee-shop-dto";
import { coffeeShopErrorMessages } from "./coffee-shop-constants";

interface EmployeeCountAggregation {
    _id: mongoose.Types.ObjectId;
    activeCount: number;
    totalCount: number;
}

interface ReportStatsAggregation {
    _id: mongoose.Types.ObjectId;
    reportsCount: number;
    firstReportDate: Date | null;
    lastReportDate: Date | null;
    totalNetProfit: number;
}

interface ShopExpenseRecord {
    coffeeShopId: mongoose.Types.ObjectId;
    type: ExpenseReportType;
    amount: number;
    date?: Date;
    validFrom?: Date;
    validTo?: Date;
}

interface ShopInventoryAuditRecord {
    coffeeShopId: mongoose.Types.ObjectId;
    shortageAmount: number;
    surplusAmount: number;
    validFrom: Date;
    validTo: Date;
}

/**
 * Encrypted integration secrets are server-side only: they are never returned
 * to clients. Clients only send a new plain-text value when changing them.
 */
const coffeeShopPublicProjection = {
    kavappPassword: 0,
    privat24ClientId: 0,
    privat24Token: 0,
};

@Injectable()
export class CoffeeShopService {
    constructor(
        @InjectModel(CoffeeShop.name)
        private readonly coffeeShopModel: Model<CoffeeShop>,
        @InjectModel(Employee.name)
        private readonly employeeModel: Model<EmployeeDocument>,
        @InjectModel(DailyReport.name)
        private readonly dailyReportModel: Model<DailyReportDocument>,
        @InjectModel(ExpenseReport.name)
        private readonly expenseReportModel: Model<ExpenseReportDocument>,
        @InjectModel(InventoryAudit.name)
        private readonly inventoryAuditModel: Model<InventoryAuditDocument>,
        private readonly workspaceService: WorkspaceService,
        private readonly workspaceMemberService: WorkspaceMemberService,
        private readonly coffeeShopAccessService: CoffeeShopAccessService,
    ) {}

    async findAllForUser(userId: string) {
        const memberships = await this.workspaceMemberService.findAllByUserId(userId);
        if (!memberships.length) {
            return [];
        }

        const ownerOrAdminWorkspaceIds = memberships
            .filter((m) => m.role === workspaceRoleKeys.owner || m.role === workspaceRoleKeys.admin)
            .map(({ workspaceId }) => workspaceId);

        const restrictedMemberships = memberships.filter(
            (m) => m.role !== workspaceRoleKeys.owner && m.role !== workspaceRoleKeys.admin,
        );
        const restrictedMemberIds = restrictedMemberships.map((m) => m._id);

        const explicitAccesses = restrictedMemberIds.length
            ? await this.coffeeShopAccessService.findAllByMemberIds(restrictedMemberIds)
            : [];

        const explicitCoffeeShopIds = explicitAccesses.map((a) => a.coffeeShopId);

        const orConditions: Array<Record<string, unknown>> = [];
        if (ownerOrAdminWorkspaceIds.length) {
            orConditions.push({ workspaceId: { $in: ownerOrAdminWorkspaceIds } });
        }
        if (explicitCoffeeShopIds.length) {
            orConditions.push({ _id: { $in: explicitCoffeeShopIds } });
        }

        if (!orConditions.length) {
            return [];
        }

        const shops = await this.coffeeShopModel
            .find({ $or: orConditions })
            .select(coffeeShopPublicProjection)
            .lean()
            .exec();

        const uniqueWorkspaceIds = [...new Set(shops.map((s) => String(s.workspaceId)))];
        const shopIds = shops.map((s) => s._id);
        const [workspaces, owners, statsByShopId, privat24ConfiguredIds] = await Promise.all([
            this.workspaceService.findByIds(uniqueWorkspaceIds),
            this.workspaceMemberService.findOwnersByWorkspaceIds(uniqueWorkspaceIds),
            this.buildCoffeeShopStatsMap(shops),
            this.findPrivat24ConfiguredShopIds(shopIds),
        ]);

        return shops.map((shop) => {
            const ws = workspaces.find((w) => String(w._id) === String(shop.workspaceId));
            const owner = owners.find((o) => String(o.workspaceId) === String(shop.workspaceId));
            const ownerUser = owner?.userId as unknown as
                | { userName?: string; email?: string; firstName?: string; lastName?: string }
                | undefined;
            const ownerName =
                [ownerUser?.firstName, ownerUser?.lastName].filter(Boolean).join(" ") ||
                ownerUser?.userName ||
                "Власник";

            const myMembership = memberships.find((m) => String(m.workspaceId) === String(shop.workspaceId));
            let myRole: string = myMembership?.role || workspaceRoleKeys.custom;
            let myPermissions: string[] = [];

            if (myRole === workspaceRoleKeys.owner || myRole === workspaceRoleKeys.admin) {
                myPermissions = ["*:*"];
            } else {
                const myShopAccess = explicitAccesses.find(
                    (a) =>
                        a.coffeeShopId.equals(shop._id) &&
                        !!myMembership &&
                        a.memberId.equals(myMembership._id),
                );
                if (myShopAccess) {
                    myRole = myShopAccess.role;
                    myPermissions = withMandatoryReadPermissions(myShopAccess.permissions || []);
                }
            }

            const isActive = resolveCoffeeShopIsActive(shop.isActive, shop.workEndDate);
            const canViewStatistics = this.canReadStatistics(myRole, myPermissions);
            const baseStats = statsByShopId.get(String(shop._id)) ?? {
                activeEmployeesCount: 0,
                totalEmployeesCount: 0,
                workingDaysCount: calculateWorkingDaysCount(shop.workStartDate, shop.workEndDate),
                reportsCount: 0,
                lastReportDate: null,
                totalNetProfit: 0,
                averageNetProfitPerShift: 0,
            };
            const stats: CoffeeShopStats = canViewStatistics
                ? baseStats
                : {
                      ...baseStats,
                      totalNetProfit: null,
                      averageNetProfitPerShift: null,
                  };

            return {
                ...shop,
                isActive,
                hasPrivat24Integration: privat24ConfiguredIds.has(String(shop._id)),
                stats,
                workspace: {
                    _id: String(shop.workspaceId),
                    name: ws?.name || "Робочий простір",
                    ownerName,
                    ownerEmail: ownerUser?.email,
                },
                myAccess: {
                    role: myRole,
                    permissions: myPermissions,
                    isOwner: myMembership?.role === workspaceRoleKeys.owner,
                },
            };
        });
    }

    findAllByWorkspace(workspaceId: string) {
        return this.coffeeShopModel.find({ workspaceId, isActive: true }).exec();
    }

    async findById(id: string) {
        const shop = await this.coffeeShopModel.findById(id).select(coffeeShopPublicProjection).exec();

        if (!shop) throw new NotFoundException(errorMessages.notFound.replace("{0}", CoffeeShop.name));

        return shop;
    }

    async findByIdAndWorkspace(id: string, workspaceId: string) {
        const shop = await this.coffeeShopModel.findOne({ _id: id, workspaceId }).exec();

        if (!shop) throw new NotFoundException(errorMessages.notFound.replace("{0}", CoffeeShop.name));

        return shop;
    }

    findByIdAndWorkspaceOrNull(id: string, workspaceId: string) {
        return this.coffeeShopModel.findOne({ _id: id, workspaceId, isActive: true }).exec();
    }

    async createCoffeeShop(dto: CreateCoffeeShopDto, workspaceId: string) {
        const workspace = await this.workspaceService.findById(workspaceId);

        if (!workspace) throw new NotFoundException(errorMessages.notFound.replace("{0}", "Workspace"));

        const limits = getWorkspacePlanLimits(workspace.planKey);
        const coffeeShopCount = await this.countByWorkspace(workspaceId);

        if (coffeeShopCount >= limits.maxCoffeeShops) {
            throw new ForbiddenException(
                coffeeShopErrorMessages.planLimitReached.replace("{0}", workspace.planKey),
            );
        }

        const hasKavappData = Boolean(
            dto.kavappEmail?.trim() || dto.kavappPassword?.trim() || dto.kavappPointId?.trim(),
        );
        const hasTelegramData = Boolean(dto.telegramChatId?.trim());

        if (!limits.allowKavappIntegration && hasKavappData) {
            throw new ForbiddenException(errorMessages.kavappPlanRestricted);
        }

        if (!limits.allowTelegramIntegration && hasTelegramData) {
            throw new ForbiddenException(coffeeShopErrorMessages.telegramPlanRestricted);
        }

        const parsedStartDate = parseOptionalDateInput(dto.workStartDate);
        const parsedEndDate = parseOptionalDateInput(dto.workEndDate);
        const normalizedIban = normalizeOptionalIban(dto.privat24Iban);
        const encryptedKavappPassword = this.encryptNewSecret(dto.kavappPassword);
        const encryptedPrivat24ClientId = this.encryptNewSecret(dto.privat24ClientId);
        const encryptedPrivat24Token = this.encryptNewSecret(dto.privat24Token);

        const data = {
            ...dto,
            workspaceId,
            privat24Iban: normalizedIban,
            workStartDate: parsedStartDate instanceof Date ? parsedStartDate : undefined,
            workEndDate: parsedEndDate instanceof Date ? parsedEndDate : undefined,
            isActive: resolveCoffeeShopIsActive(
                dto.isActive ?? true,
                parsedEndDate instanceof Date ? parsedEndDate : undefined,
            ),
        };

        const shop = new this.coffeeShopModel({
            ...data,
            kavappPassword: encryptedKavappPassword,
            privat24ClientId: encryptedPrivat24ClientId,
            privat24Token: encryptedPrivat24Token,
        });

        const saved = await shop.save();
        const result = this.stripSecrets(saved.toObject());

        return {
            ...result,
            hasPrivat24Integration: Boolean(encryptedPrivat24ClientId && encryptedPrivat24Token),
        };
    }

    async updateCoffeeShop(id: string, workspaceId: string, dto: UpdateCoffeeShopDto) {
        const workspace = await this.workspaceService.findById(workspaceId);

        if (!workspace) throw new NotFoundException(errorMessages.notFound.replace("{0}", "Workspace"));

        const limits = getWorkspacePlanLimits(workspace.planKey);

        const hasKavappData = Boolean(
            dto.kavappEmail?.trim() || dto.kavappPassword?.trim() || dto.kavappPointId?.trim(),
        );
        const hasTelegramData = Boolean(dto.telegramChatId?.trim());

        if (!limits.allowKavappIntegration && hasKavappData) {
            throw new ForbiddenException(errorMessages.kavappPlanRestricted);
        }

        if (!limits.allowTelegramIntegration && hasTelegramData) {
            throw new ForbiddenException(coffeeShopErrorMessages.telegramPlanRestricted);
        }

        const updateQuery = this.buildCoffeeShopUpdateQuery(dto);

        const updated = await this.coffeeShopModel.findOneAndUpdate({ _id: id, workspaceId }, updateQuery, {
            new: true,
        });

        if (!updated) throw new NotFoundException(errorMessages.notFound.replace("{0}", CoffeeShop.name));

        const result = this.stripSecrets(updated.toObject());
        const privat24ConfiguredIds = await this.findPrivat24ConfiguredShopIds([updated._id]);

        return {
            ...result,
            hasPrivat24Integration: privat24ConfiguredIds.has(String(updated._id)),
        };
    }

    async clearPrivat24Credentials(id: string, workspaceId: string) {
        const updated = await this.coffeeShopModel
            .findOneAndUpdate(
                { _id: id, workspaceId },
                {
                    $unset: {
                        privat24ClientId: "",
                        privat24Token: "",
                        privat24Iban: "",
                    },
                },
                { new: true },
            )
            .select(coffeeShopPublicProjection)
            .exec();

        if (!updated) throw new NotFoundException(errorMessages.notFound.replace("{0}", CoffeeShop.name));

        return {
            success: true,
            hasPrivat24Integration: false,
        };
    }

    async deleteCoffeeShop(id: string) {
        const db = this.coffeeShopModel.db;
        const coffeeShopObjectId = new mongoose.Types.ObjectId(id);

        for (const coffeeShopCollection of coffeeShopDataCollectionsToClean) {
            await db.collection(coffeeShopCollection).deleteMany({ coffeeShopId: coffeeShopObjectId });
        }

        await this.coffeeShopAccessService.deleteByCoffeeShopId(id);

        await this.coffeeShopModel.findByIdAndDelete(id).exec();

        return { success: true };
    }

    countByWorkspace(workspaceId: string) {
        return this.coffeeShopModel.countDocuments({ workspaceId, isActive: true });
    }

    private buildCoffeeShopUpdateQuery(dto: UpdateCoffeeShopDto) {
        const {
            workStartDate,
            workEndDate,
            kavappPassword,
            privat24ClientId,
            privat24Token,
            privat24Iban,
            ...restDto
        } = dto;
        const parsedStartDate = parseOptionalDateInput(workStartDate);
        const parsedEndDate = parseOptionalDateInput(workEndDate);

        const setFields: Record<string, unknown> = { ...restDto };
        const unsetFields: Record<string, ""> = {};

        const encryptedKavappPassword = this.encryptNewSecret(kavappPassword);
        if (encryptedKavappPassword) {
            setFields.kavappPassword = encryptedKavappPassword;
        }

        const encryptedPrivat24ClientId = this.encryptNewSecret(privat24ClientId);
        if (encryptedPrivat24ClientId) {
            setFields.privat24ClientId = encryptedPrivat24ClientId;
        }

        const encryptedPrivat24Token = this.encryptNewSecret(privat24Token);
        if (encryptedPrivat24Token) {
            setFields.privat24Token = encryptedPrivat24Token;
        }

        if (privat24Iban !== undefined) {
            const normalizedIban = normalizeOptionalIban(privat24Iban);

            if (normalizedIban) {
                setFields.privat24Iban = normalizedIban;
            } else {
                unsetFields.privat24Iban = "";
            }
        }

        if (parsedStartDate === null) {
            unsetFields.workStartDate = "";
        } else if (parsedStartDate instanceof Date) {
            setFields.workStartDate = parsedStartDate;
        }

        if (parsedEndDate === null) {
            unsetFields.workEndDate = "";
        } else if (parsedEndDate instanceof Date) {
            setFields.workEndDate = parsedEndDate;
            if (!resolveCoffeeShopIsActive(true, parsedEndDate)) {
                setFields.isActive = false;
            }
        }

        const updateQuery: { $set: Record<string, unknown>; $unset?: Record<string, ""> } = {
            $set: setFields,
        };

        if (Object.keys(unsetFields).length > 0) {
            updateQuery.$unset = unsetFields;
        }

        return updateQuery;
    }

    /**
     * Returns the ciphertext for a newly submitted secret, or `undefined`
     * when nothing should be written. An empty value or a value that is already
     * in our encrypted format (e.g. a stored ciphertext echoed back by an old
     * client) must never be re-encrypted — otherwise the saved secret turns
     * into garbage and external authorization breaks.
     */
    private encryptNewSecret(secret?: string) {
        const trimmed = secret?.trim();

        if (!trimmed || isEncrypted(trimmed)) {
            return undefined;
        }

        return encrypt(trimmed);
    }

    private stripSecrets<T extends Partial<CoffeeShop>>(shop: T): T {
        const copy = { ...shop };
        delete copy.kavappPassword;
        delete copy.privat24ClientId;
        delete copy.privat24Token;

        return copy;
    }

    /**
     * Queries only `_id` of shops that have both encrypted Privat24 secrets
     * populated, so secret ciphertexts are never loaded during list/update reads.
     */
    private async findPrivat24ConfiguredShopIds(shopIds: mongoose.Types.ObjectId[]): Promise<Set<string>> {
        if (!shopIds.length) {
            return new Set();
        }

        const configured = await this.coffeeShopModel
            .find({
                _id: { $in: shopIds },
                privat24ClientId: { $type: "string", $ne: "" },
                privat24Token: { $type: "string", $ne: "" },
            })
            .select("_id")
            .lean<Array<{ _id: mongoose.Types.ObjectId }>>()
            .exec();

        return new Set(configured.map((item) => String(item._id)));
    }

    private async buildCoffeeShopStatsMap(
        shops: Array<{ _id: mongoose.Types.ObjectId; workStartDate?: Date; workEndDate?: Date }>,
    ): Promise<Map<string, CoffeeShopStats>> {
        const statsMap = new Map<string, CoffeeShopStats>();

        if (!shops.length) {
            return statsMap;
        }

        const shopIds = shops.map((shop) => shop._id);
        const startOfTomorrow = startOfDay(addDays(new Date(), 1));

        const [employeeCounts, reportStats, expenseReports, inventoryAudits] = await Promise.all([
            this.employeeModel
                .aggregate<EmployeeCountAggregation>([
                    {
                        $match: {
                            coffeeShopId: { $in: shopIds },
                        },
                    },
                    {
                        $group: {
                            _id: "$coffeeShopId",
                            totalCount: { $sum: 1 },
                            activeCount: {
                                $sum: {
                                    $cond: [
                                        {
                                            $or: [
                                                { $eq: [{ $ifNull: ["$employmentEndDate", null] }, null] },
                                                { $gte: ["$employmentEndDate", startOfTomorrow] },
                                            ],
                                        },
                                        1,
                                        0,
                                    ],
                                },
                            },
                        },
                    },
                ])
                .exec(),
            this.dailyReportModel
                .aggregate<ReportStatsAggregation>([
                    {
                        $match: {
                            coffeeShopId: { $in: shopIds },
                        },
                    },
                    {
                        $group: {
                            _id: "$coffeeShopId",
                            reportsCount: { $sum: 1 },
                            firstReportDate: { $min: "$date" },
                            lastReportDate: { $max: "$date" },
                            totalNetProfit: { $sum: { $ifNull: ["$netProfit", 0] } },
                        },
                    },
                ])
                .exec(),
            this.expenseReportModel
                .find({ coffeeShopId: { $in: shopIds } })
                .select("coffeeShopId type amount date validFrom validTo")
                .lean<ShopExpenseRecord[]>()
                .exec(),
            this.inventoryAuditModel
                .find({ coffeeShopId: { $in: shopIds } })
                .select("coffeeShopId shortageAmount surplusAmount validFrom validTo")
                .lean<ShopInventoryAuditRecord[]>()
                .exec(),
        ]);

        const employeeCountByShopId = new Map(
            employeeCounts.map((item) => [
                String(item._id),
                { activeCount: item.activeCount, totalCount: item.totalCount },
            ]),
        );
        const reportStatsByShopId = new Map(
            reportStats.map((item) => [
                String(item._id),
                {
                    reportsCount: item.reportsCount,
                    firstReportDate: item.firstReportDate ?? null,
                    lastReportDate: item.lastReportDate ?? null,
                    grossNetProfit: item.totalNetProfit ?? 0,
                },
            ]),
        );
        const expensesByShopId = this.groupByCoffeeShopId(expenseReports);
        const auditsByShopId = this.groupByCoffeeShopId(inventoryAudits);

        for (const shop of shops) {
            const shopId = String(shop._id);
            const employeeInfo = employeeCountByShopId.get(shopId);
            const reportInfo = reportStatsByShopId.get(shopId);
            const reportsCount = reportInfo?.reportsCount ?? 0;

            const totalNetProfit = this.calculateAllTimeNetProfitAfterExpenses(
                reportInfo,
                expensesByShopId.get(shopId) ?? [],
                auditsByShopId.get(shopId) ?? [],
            );

            statsMap.set(shopId, {
                activeEmployeesCount: employeeInfo?.activeCount ?? 0,
                totalEmployeesCount: employeeInfo?.totalCount ?? 0,
                workingDaysCount: calculateWorkingDaysCount(shop.workStartDate, shop.workEndDate),
                reportsCount,
                lastReportDate: reportInfo?.lastReportDate ?? null,
                totalNetProfit,
                averageNetProfitPerShift: reportsCount > 0 ? round(totalNetProfit / reportsCount) : 0,
            });
        }

        return statsMap;
    }

    private groupByCoffeeShopId<T extends { coffeeShopId: mongoose.Types.ObjectId }>(items: T[]) {
        const grouped = new Map<string, T[]>();

        for (const item of items) {
            const shopId = String(item.coffeeShopId);
            const existing = grouped.get(shopId);

            if (existing) {
                existing.push(item);
            } else {
                grouped.set(shopId, [item]);
            }
        }

        return grouped;
    }

    private calculateAllTimeNetProfitAfterExpenses(
        reportInfo:
            | {
                  reportsCount: number;
                  firstReportDate: Date | null;
                  lastReportDate: Date | null;
                  grossNetProfit: number;
              }
            | undefined,
        expenses: ShopExpenseRecord[],
        audits: ShopInventoryAuditRecord[],
    ) {
        if (!reportInfo?.reportsCount || !reportInfo.firstReportDate || !reportInfo.lastReportDate) {
            return 0;
        }

        const periodStart = getStartOfDay(reportInfo.firstReportDate);
        const periodEnd = getEndOfDay(reportInfo.lastReportDate);

        let totalExpensesAmount = 0;

        for (const expense of expenses) {
            if (expense.type === expenseReportTypes.daily) {
                if (expense.date && expense.date >= periodStart && expense.date <= periodEnd) {
                    totalExpensesAmount += expense.amount;
                }
            } else if (expense.type === expenseReportTypes.monthly) {
                const { amount } = calculateMonthlyExpenseApportioned(periodStart, periodEnd, expense);
                totalExpensesAmount += amount;
            }
        }

        let inventoryAdjustmentAmount = 0;

        for (const audit of audits) {
            const { surplusAmount, shortageAmount } = calculateInventoryAuditApportioned(
                periodStart,
                periodEnd,
                audit,
            );
            inventoryAdjustmentAmount += surplusAmount - shortageAmount;
        }

        return round(reportInfo.grossNetProfit - totalExpensesAmount + inventoryAdjustmentAmount);
    }

    private canReadStatistics(role: string, permissions: string[]) {
        const isOwnerOrAdmin = role === workspaceRoleKeys.owner || role === workspaceRoleKeys.admin;

        return hasResourcePermission(
            permissions,
            resourceNames.statistics,
            permissionActions.read,
            isOwnerOrAdmin,
        );
    }
}
