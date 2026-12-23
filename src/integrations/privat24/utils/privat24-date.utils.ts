import { differenceInCalendarDays, format, isValid, parse, subDays } from "date-fns";
import { BadRequestException } from "@nestjs/common";
import { privat24Defaults } from "../constants/privat24-defaults";
import { privat24ErrorMessages } from "../constants/privat24-error-messages";
import type { Privat24StatementPeriod } from "../types/privat24.types";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const privat24DateRegex = /^\d{2}\.\d{2}\.\d{4}$/;
const privat24DateTimeRegex = /^(\d{2})\.(\d{2})\.(\d{4})[ T](\d{2}:\d{2}:\d{2})$/;
const ukrainianIbanRegex = /^UA\d{27}$/;

/**
 * Converts an ISO date (`YYYY-MM-DD`) into Privat24 AutoClient format (`DD-MM-YYYY`).
 */
export function toPrivat24DateParam(isoDate: string): string {
    const parsed = parseIsoDate(isoDate);

    return format(parsed, "dd-MM-yyyy");
}

/**
 * Normalizes a Privat24 date (`DD.MM.YYYY` or `DD.MM.YYYY HH:mm:ss`) into an ISO string.
 * Falls back to the raw value when the format is unrecognized.
 */
export function parsePrivat24DateTime(rawDateTime?: string, rawDate?: string, rawTime?: string): string {
    if (rawDateTime) {
        const match = rawDateTime.trim().match(privat24DateTimeRegex);

        if (match) {
            const [, day, month, year, time] = match;

            return `${year}-${month}-${day}T${time}`;
        }
    }

    if (rawDate) {
        const trimmedDate = rawDate.trim();

        if (privat24DateRegex.test(trimmedDate)) {
            const [day, month, year] = trimmedDate.split(".");
            const trimmedTime = rawTime?.trim();

            if (trimmedTime && /^\d{2}:\d{2}(:\d{2})?$/.test(trimmedTime)) {
                return `${year}-${month}-${day}T${trimmedTime.length === 5 ? `${trimmedTime}:00` : trimmedTime}`;
            }

            return `${year}-${month}-${day}T00:00:00`;
        }
    }

    return rawDateTime ?? rawDate ?? "";
}

/**
 * Resolves and validates a statement date range.
 * Defaults to the last `defaultRangeDays` days when omitted.
 */
export function resolveStatementPeriod(startDate?: string, endDate?: string): Privat24StatementPeriod {
    const today = new Date();
    const resolvedEnd = endDate?.trim() || format(today, "yyyy-MM-dd");
    const resolvedStart =
        startDate?.trim() ||
        format(subDays(parseIsoDate(resolvedEnd), privat24Defaults.defaultRangeDays), "yyyy-MM-dd");

    const start = parseIsoDate(resolvedStart);
    const end = parseIsoDate(resolvedEnd);

    if (start > end) {
        throw new BadRequestException(privat24ErrorMessages.invalidDateRange);
    }

    const daysDiff = differenceInCalendarDays(end, start);

    if (daysDiff > privat24Defaults.maxDateRangeDays) {
        throw new BadRequestException(privat24ErrorMessages.dateRangeTooLarge);
    }

    return { startDate: resolvedStart, endDate: resolvedEnd };
}

/**
 * Normalizes and validates an optional Ukrainian IBAN (`UA` + 27 digits).
 */
export function normalizeOptionalIban(rawIban?: string): string | undefined {
    const cleaned = rawIban?.replace(/\s+/g, "").toUpperCase();

    if (!cleaned) {
        return undefined;
    }

    if (!ukrainianIbanRegex.test(cleaned)) {
        throw new BadRequestException(privat24ErrorMessages.invalidIban);
    }

    return cleaned;
}

function parseIsoDate(value: string): Date {
    if (!isoDateRegex.test(value)) {
        throw new BadRequestException(privat24ErrorMessages.invalidDateRange);
    }

    const parsed = parse(value, "yyyy-MM-dd", new Date());

    if (!isValid(parsed) || format(parsed, "yyyy-MM-dd") !== value) {
        throw new BadRequestException(privat24ErrorMessages.invalidDateRange);
    }

    return parsed;
}
