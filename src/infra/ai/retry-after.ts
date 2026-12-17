export function parseRetryAfter(headerValue: string | null): number | undefined {
    if (!headerValue) return undefined;

    const seconds = Number(headerValue);

    return Number.isFinite(seconds) ? seconds : undefined;
}
