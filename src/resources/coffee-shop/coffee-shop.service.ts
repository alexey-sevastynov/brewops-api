import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { addDays, startOfDay } from "date-fns";
import mongoose, { Model } from "mongoose";
import { getWorkspacePlanLimits } from "../../common/config/workspace-plan.config";
import { encrypt } from "../../common/utils/crypto";
import { errorMessages } from "../../common/constants/error-messages";
import { coffeeShopDataCollectionsToClean } from "../../common/constants/coffee-shop-data-collections";
import { WorkspaceService } from "../workspace/workspace.service";
import { WorkspaceMemberService } from "../workspace-member/workspace-member.service";
import { CoffeeShopAccessService } from "../coffee-shop-access/coffee-shop-access.service";
import { workspaceRoleKeys } from "../workspace-member/enums/workspace-role-key";
import { Employee, type EmployeeDocument } from "./employee/employee-schema";
import { DailyReport, type DailyReportDocument } from "./daily-report/daily-report-schema";
import { CoffeeShop } from "./coffee-shop-schema";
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
    count: number;
}

interface ReportStatsAggregation {
    _id: mongoose.Types.ObjectId;
    reportsCount: number;
    lastReportDate: Date | null;
}

@Injectable()
export class CoffeeShopService {
    constructor(
        @InjectModel(CoffeeShop.name)
        private readonly coffeeShopModel: Model<CoffeeShop>,
        @InjectModel(Employee.name)
        private readonly employeeModel: Model<EmployeeDocument>,
        @InjectModel(DailyReport.name)
        private readonly dailyReportModel: Model<DailyReportDocument>,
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

        const shops = await this.coffeeShopModel.find({ $or: orConditions }).lean().exec();

        const uniqueWorkspaceIds = [...new Set(shops.map((s) => String(s.workspaceId)))];
        const [workspaces, owners, statsByShopId] = await Promise.all([
            this.workspaceService.findByIds(uniqueWorkspaceIds),
            this.workspaceMemberService.findOwnersByWorkspaceIds(uniqueWorkspaceIds),
            this.buildCoffeeShopStatsMap(shops),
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
                    myPermissions = myShopAccess.permissions || [];
                }
            }

            const isActive = resolveCoffeeShopIsActive(shop.isActive, shop.workEndDate);
            const stats = statsByShopId.get(String(shop._id)) ?? {
                activeEmployeesCount: 0,
                workingDaysCount: calculateWorkingDaysCount(shop.workStartDate, shop.workEndDate),
                reportsCount: 0,
                lastReportDate: null,
            };

            return {
                ...shop,
                isActive,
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
        const shop = await this.coffeeShopModel.findById(id).exec();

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

        const data = {
            ...dto,
            workspaceId,
            workStartDate: parsedStartDate instanceof Date ? parsedStartDate : undefined,
            workEndDate: parsedEndDate instanceof Date ? parsedEndDate : undefined,
            isActive: resolveCoffeeShopIsActive(
                dto.isActive ?? true,
                parsedEndDate instanceof Date ? parsedEndDate : undefined,
            ),
            kavappPassword: dto.kavappPassword ? encrypt(dto.kavappPassword) : undefined,
        };

        const shop = new this.coffeeShopModel(data);

        return shop.save();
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

        return updated;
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
        const { workStartDate, workEndDate, ...restDto } = dto;
        const parsedStartDate = parseOptionalDateInput(workStartDate);
        const parsedEndDate = parseOptionalDateInput(workEndDate);

        const setFields: Record<string, unknown> = {
            ...restDto,
            kavappPassword: dto.kavappPassword ? encrypt(dto.kavappPassword) : undefined,
        };
        const unsetFields: Record<string, ""> = {};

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

    private async buildCoffeeShopStatsMap(
        shops: Array<{ _id: mongoose.Types.ObjectId; workStartDate?: Date; workEndDate?: Date }>,
    ): Promise<Map<string, CoffeeShopStats>> {
        const statsMap = new Map<string, CoffeeShopStats>();

        if (!shops.length) {
            return statsMap;
        }

        const shopIds = shops.map((shop) => shop._id);
        const startOfTomorrow = startOfDay(addDays(new Date(), 1));

        const [employeeCounts, reportStats] = await Promise.all([
            this.employeeModel
                .aggregate<EmployeeCountAggregation>([
                    {
                        $match: {
                            coffeeShopId: { $in: shopIds },
                            $or: [
                                { employmentEndDate: null },
                                { employmentEndDate: { $gte: startOfTomorrow } },
                            ],
                        },
                    },
                    {
                        $group: {
                            _id: "$coffeeShopId",
                            count: { $sum: 1 },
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
                            lastReportDate: { $max: "$date" },
                        },
                    },
                ])
                .exec(),
        ]);

        const employeeCountByShopId = new Map(employeeCounts.map((item) => [String(item._id), item.count]));
        const reportStatsByShopId = new Map(
            reportStats.map((item) => [
                String(item._id),
                { reportsCount: item.reportsCount, lastReportDate: item.lastReportDate ?? null },
            ]),
        );

        for (const shop of shops) {
            const shopId = String(shop._id);
            const reportInfo = reportStatsByShopId.get(shopId);

            statsMap.set(shopId, {
                activeEmployeesCount: employeeCountByShopId.get(shopId) ?? 0,
                workingDaysCount: calculateWorkingDaysCount(shop.workStartDate, shop.workEndDate),
                reportsCount: reportInfo?.reportsCount ?? 0,
                lastReportDate: reportInfo?.lastReportDate ?? null,
            });
        }

        return statsMap;
    }
}
