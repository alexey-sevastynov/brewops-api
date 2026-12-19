import { Injectable, Logger } from "@nestjs/common";
import { kavappLogMessages } from "../constants/kavapp-log-messages";

@Injectable()
export class KavappLogService {
    private readonly logger = new Logger(KavappLogService.name);

    logContractChanged(endpoint: string, problems: string[]): void {
        this.logger.error(kavappLogMessages.contractChanged(endpoint, problems));
    }

    logRequestFailed(endpoint: string, error: unknown): void {
        this.logger.error(kavappLogMessages.requestFailed(endpoint, getErrorMessage(error)));
    }
}

function getErrorMessage(error: unknown) {
    if (error instanceof Error) return error.message;

    return String(error);
}
