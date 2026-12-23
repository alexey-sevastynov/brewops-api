import { Injectable, Logger } from "@nestjs/common";

/**
 * Secret-safe logger for the Privat24 integration.
 * Never logs credentials, authorization headers, tokens, or raw Axios error objects.
 */
@Injectable()
export class Privat24LogService {
    private readonly logger = new Logger(Privat24LogService.name);

    logContractChanged(endpoint: string, problems: string[]): void {
        this.logger.error(`Privat24 contract changed on ${endpoint}: ${problems.join("; ")}`);
    }

    logRequestFailed(endpoint: string, status?: number, reason?: string): void {
        const statusPart = status !== undefined ? ` status=${status}` : "";
        const reasonPart = reason ? ` reason=${sanitizeReason(reason)}` : "";

        this.logger.error(`Privat24 request failed on ${endpoint}${statusPart}${reasonPart}`);
    }
}

function sanitizeReason(reason: string): string {
    return reason.replace(/[\r\n]+/g, " ").slice(0, 200);
}
