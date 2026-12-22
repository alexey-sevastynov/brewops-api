import { Body, Controller, ForbiddenException, Get, Post, Query, Req } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import type { Types } from "mongoose";
import { tableAnalysisMessages } from "./constants/table-analysis-labels";
import { AnalyzeTableDto } from "./dto/analyze-table.dto";
import { SendTableAnalysisTelegramDto } from "./dto/send-table-analysis-telegram.dto";
import { TableAnalysisService } from "./services/table-analysis.service";
import type { TableAnalysisContext } from "./types/table-analysis";
import { type WorkspacePlanKey, workspacePlanKeys } from "../workspace/enums/workspace-plan-key";
import { CheckPermission } from "../auth/decorators/check-permission.decorator";
import { resourceNames } from "../../common/constants/resource-names";
import { permissionActions } from "../../common/enums/permission-action";

interface TableAnalysisRequest {
    workspace?: { _id?: Types.ObjectId; planKey?: WorkspacePlanKey };
    coffeeShop?: { telegramChatId?: string };
}

@ApiTags("AI Table Analysis")
@Controller("coffee-shops/:coffeeShopId/ai/table-analysis")
export class TableAnalysisController {
    constructor(private readonly tableAnalysisService: TableAnalysisService) {}

    @Get("status")
    @CheckPermission(resourceNames.aiAnalysis, permissionActions.read)
    @ApiOperation({ summary: "Get AI analysis availability, presets and daily quota for a table" })
    @ApiResponse({ status: 200, description: "Returns profile presets and remaining daily requests." })
    getStatus(@Query("profileKey") profileKey: string | undefined, @Req() request: TableAnalysisRequest) {
        return this.tableAnalysisService.getStatus(this.getContext(request), profileKey);
    }

    @Post()
    @CheckPermission(resourceNames.aiAnalysis, permissionActions.read)
    @ApiOperation({ summary: "Analyze a table JSON snapshot with AI" })
    @ApiResponse({ status: 201, description: "Returns structured or plain-text analysis." })
    analyze(@Body() dto: AnalyzeTableDto, @Req() request: TableAnalysisRequest) {
        return this.tableAnalysisService.analyze(this.getContext(request), dto);
    }

    @Post("telegram")
    @CheckPermission(resourceNames.aiAnalysis, permissionActions.write)
    @ApiOperation({ summary: "Send an AI analysis result to the coffee shop Telegram chat" })
    @ApiResponse({ status: 201, description: "Sends the message and returns the number of chunks." })
    sendToTelegram(@Body() dto: SendTableAnalysisTelegramDto, @Req() request: TableAnalysisRequest) {
        return this.tableAnalysisService.sendToTelegram(request.coffeeShop?.telegramChatId, dto.text);
    }

    private getContext(request: TableAnalysisRequest): TableAnalysisContext {
        const workspace = request.workspace;

        if (!workspace?._id) throw new ForbiddenException(tableAnalysisMessages.workspaceRequired);

        return {
            workspaceId: String(workspace._id),
            planKey: workspace.planKey ?? workspacePlanKeys.free,
        };
    }
}
