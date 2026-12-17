import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { TelegramModule } from "../../infra/telegram/telegram.module";
import { TableAnalysisController } from "./ai-analysis.controller";
import { AiUsage, AiUsageSchema } from "./ai-usage-schema";
import { TableAnalysisQuotaService } from "./services/table-analysis-quota.service";
import { TableAnalysisService } from "./services/table-analysis.service";

@Module({
    imports: [MongooseModule.forFeature([{ name: AiUsage.name, schema: AiUsageSchema }]), TelegramModule],
    controllers: [TableAnalysisController],
    providers: [TableAnalysisService, TableAnalysisQuotaService],
})
export class AiAnalysisModule {}
