interface AiApiErrorOptions {
    statusCode?: number;
    retryAfterSeconds?: number;
}

export class AiApiError extends Error {
    readonly statusCode?: number;
    readonly retryAfterSeconds?: number;

    constructor(message: string, options: AiApiErrorOptions = {}) {
        super(message);
        this.name = "AiApiError";
        this.statusCode = options.statusCode;
        this.retryAfterSeconds = options.retryAfterSeconds;
    }
}
