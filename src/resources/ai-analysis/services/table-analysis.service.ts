import {
    BadGatewayException,
    BadRequestException,
    HttpException,
    Injectable,
    Logger,
    ServiceUnavailableException,
} from "@nestjs/common";
import { AiApiError } from "../../../infra/ai/ai-api-error";
import { AiService } from "../../../infra/ai/ai.service";
import { TelegramService } from "../../../infra/telegram/telegram.service";
import { tableAnalysisLimits, tableAnalysisMessages } from "../constants/table-analysis-labels";
import {
    resolveTableAnalysisProfile,
    type TableAnalysisProfile,
    type TableAnalysisPreset,
} from "../constants/table-analysis-profiles";
import type { AnalyzeTableDto } from "../dto/analyze-table.dto";
import type { TableAnalysisContext, TableAnalysisResult, TableAnalysisStatus } from "../types/table-analysis";
import { parseStructuredAnswer } from "../utils/table-analysis-parser";
import { buildTableAnalysisMessages } from "../utils/table-analysis-prompt";
import { splitTelegramMessage } from "../utils/table-analysis-telegram";
import { TableAnalysisQuotaService } from "./table-analysis-quota.service";

interface ResolvedTask {
    mode: "structured" | "text";
    task: string;
    presetId?: string;
}

@Injectable()
export class TableAnalysisService {
    private readonly logger = new Logger(TableAnalysisService.name);

    constructor(
        private readonly aiService: AiService,
        private readonly quotaService: TableAnalysisQuotaService,
        private readonly telegramService: TelegramService,
    ) {}

    async getStatus(context: TableAnalysisContext, profileKey?: string): Promise<TableAnalysisStatus> {
        const profile = resolveTableAnalysisProfile(profileKey);
        const usage = await this.quotaService.getUsage(context.workspaceId, context.planKey);

        return {
            profileKey: profile.key,
            presets: profile.presets.map(({ id, label }) => ({ id, label })),
            models: this.aiService.getModels(),
            usage,
        };
    }

    async analyze(context: TableAnalysisContext, dto: AnalyzeTableDto): Promise<TableAnalysisResult> {
        const profile = resolveTableAnalysisProfile(dto.profileKey);
        const resolvedTask = this.resolveTask(profile, dto);

        this.validatePayload(dto);

        const usage = await this.quotaService.consume(context.workspaceId, context.planKey);

        try {
            const prompt = buildTableAnalysisMessages({
                systemPrompt: profile.systemPrompt,
                columns: dto.columns,
                rows: dto.rows,
                totalRows: dto.totalRows ?? dto.rows.length,
                tableTitle: dto.tableTitle,
                task: resolvedTask.task,
                mode: resolvedTask.mode,
                maxDataChars: this.aiService.getPromptLimits().maxDataChars,
            });
            const rowsTotal = dto.totalRows ?? dto.rows.length;
            const completion = await this.aiService.complete(prompt.messages, {
                maxTokens:
                    resolvedTask.mode === "structured"
                        ? tableAnalysisLimits.structuredMaxTokens
                        : tableAnalysisLimits.textMaxTokens,
                temperature: tableAnalysisLimits.temperature,
                timeoutMs: tableAnalysisLimits.timeoutMs,
            });
            const rawAnswer = completion.content;

            if (resolvedTask.mode === "structured") {
                const structuredAnswer = parseStructuredAnswer(rawAnswer);

                if (structuredAnswer) {
                    return {
                        kind: "structured",
                        presetId: resolvedTask.presetId,
                        structured: structuredAnswer,
                        model: completion.model,
                        usedFallback: completion.usedFallback,
                        rowsIncluded: prompt.includedRows,
                        rowsTotal,
                        usage,
                    };
                }
            }

            return {
                kind: "text",
                presetId: resolvedTask.presetId,
                text: rawAnswer.trim(),
                model: completion.model,
                usedFallback: completion.usedFallback,
                rowsIncluded: prompt.includedRows,
                rowsTotal,
                usage,
            };
        } catch (error) {
            await this.quotaService.refund(context.workspaceId);

            if (error instanceof HttpException) throw error;

            if (error instanceof AiApiError) {
                this.logger.warn(
                    `AI provider error (status ${error.statusCode ?? "unknown"}): ${error.message}`,
                );

                if (error.statusCode === 402 || error.statusCode === 429) {
                    throw new ServiceUnavailableException(tableAnalysisMessages.aiUnavailable);
                }
            }

            this.logger.error("Table analysis AI request failed", error as Error);

            throw new BadGatewayException(tableAnalysisMessages.aiFailed);
        }
    }

    async sendToTelegram(chatId: string | undefined, text: string) {
        if (!chatId) throw new BadRequestException(tableAnalysisMessages.telegramNotConfigured);

        const chunks = splitTelegramMessage(text);

        if (!chunks.length) throw new BadRequestException(tableAnalysisMessages.noData);

        for (const chunk of chunks) {
            await this.telegramService.sendMessage(chatId, chunk, null);
        }

        return { sent: chunks.length };
    }

    private resolveTask(profile: TableAnalysisProfile, dto: AnalyzeTableDto): ResolvedTask {
        if (dto.presetId) {
            const preset = this.findPreset(profile, dto.presetId);

            if (!preset) throw new BadRequestException(tableAnalysisMessages.unknownPreset);

            return { mode: "structured", task: preset.prompt, presetId: preset.id };
        }

        const prompt = dto.prompt?.trim();

        if (!prompt) throw new BadRequestException(tableAnalysisMessages.promptRequired);

        return { mode: "text", task: prompt };
    }

    private findPreset(profile: TableAnalysisProfile, presetId: string): TableAnalysisPreset | undefined {
        return profile.presets.find((preset) => preset.id === presetId);
    }

    private validatePayload(dto: AnalyzeTableDto) {
        if (!dto.rows?.length || !dto.columns?.length) {
            throw new BadRequestException(tableAnalysisMessages.noData);
        }

        if (JSON.stringify(dto.rows).length > tableAnalysisLimits.maxPayloadChars) {
            throw new BadRequestException(tableAnalysisMessages.payloadTooLarge);
        }
    }
}
