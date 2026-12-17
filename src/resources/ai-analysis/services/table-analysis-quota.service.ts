import { HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import { getWorkspacePlanLimits } from "../../../common/config/workspace-plan.config";
import type { WorkspacePlanKey } from "../../workspace/enums/workspace-plan-key";
import { AiUsage, AiUsageDocument } from "../ai-usage-schema";
import { tableAnalysisMessages } from "../constants/table-analysis-labels";
import type { TableAnalysisUsage } from "../types/table-analysis";
import { getKyivDateKey } from "../utils/table-analysis-date";

const usageRetentionMs = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class TableAnalysisQuotaService {
    constructor(@InjectModel(AiUsage.name) private readonly usageModel: Model<AiUsageDocument>) {}

    async getUsage(workspaceId: string, planKey: WorkspacePlanKey): Promise<TableAnalysisUsage> {
        const dailyLimit = this.getDailyLimit(planKey);
        const dateKey = getKyivDateKey();
        const usage = await this.usageModel
            .findOne({ workspaceId: new Types.ObjectId(workspaceId), dateKey })
            .lean()
            .exec();

        return this.toUsage(dailyLimit, usage?.count ?? 0);
    }

    async consume(workspaceId: string, planKey: WorkspacePlanKey): Promise<TableAnalysisUsage> {
        const dailyLimit = this.getDailyLimit(planKey);
        const dateKey = getKyivDateKey();
        const usage = await this.incrementUsage(workspaceId, dateKey);

        if (dailyLimit !== null && usage.count > dailyLimit) {
            await this.usageModel.updateOne({ _id: usage._id }, { $inc: { count: -1 } }).exec();

            throw new HttpException(
                tableAnalysisMessages.dailyLimitExceeded.replace("{0}", String(dailyLimit)),
                HttpStatus.TOO_MANY_REQUESTS,
            );
        }

        return this.toUsage(dailyLimit, usage.count);
    }

    async refund(workspaceId: string) {
        const dateKey = getKyivDateKey();

        await this.usageModel
            .updateOne(
                { workspaceId: new Types.ObjectId(workspaceId), dateKey, count: { $gt: 0 } },
                { $inc: { count: -1 } },
            )
            .exec();
    }

    private getDailyLimit(planKey: WorkspacePlanKey): number | null {
        const limit = getWorkspacePlanLimits(planKey).aiAnalysisDailyLimit;

        return Number.isFinite(limit) ? limit : null;
    }

    private toUsage(dailyLimit: number | null, used: number): TableAnalysisUsage {
        return {
            dailyLimit,
            used,
            remaining: dailyLimit === null ? null : Math.max(0, dailyLimit - used),
        };
    }

    private async incrementUsage(workspaceId: string, dateKey: string): Promise<AiUsageDocument> {
        const filter = { workspaceId: new Types.ObjectId(workspaceId), dateKey };
        const update = {
            $inc: { count: 1 },
            $setOnInsert: { expiresAt: new Date(Date.now() + usageRetentionMs) },
        };
        const options = { upsert: true, new: true };

        try {
            const usage = await this.usageModel.findOneAndUpdate(filter, update, options).exec();

            if (!usage) throw new Error(tableAnalysisMessages.usageWriteFailed);

            return usage;
        } catch (error) {
            if (!this.isDuplicateKeyError(error)) throw error;

            const usage = await this.usageModel.findOneAndUpdate(filter, update, options).exec();

            if (!usage) throw new Error(tableAnalysisMessages.usageWriteFailed);

            return usage;
        }
    }

    private isDuplicateKeyError(error: unknown): boolean {
        return (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            (error as { code?: unknown }).code === 11000
        );
    }
}
