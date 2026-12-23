import { BadRequestException } from "@nestjs/common";
import {
    normalizeOptionalIban,
    parsePrivat24DateTime,
    resolveStatementPeriod,
    toPrivat24DateParam,
} from "./privat24-date.utils";

describe("privat24-date.utils", () => {
    it("converts ISO date to Privat24 DD-MM-YYYY format", () => {
        expect(toPrivat24DateParam("2026-12-23")).toBe("23-12-2026");
    });

    it("parses Privat24 datetime strings", () => {
        expect(parsePrivat24DateTime("23.12.2026 14:35:09")).toBe("2026-12-23T14:35:09");
        expect(parsePrivat24DateTime(undefined, "23.12.2026", "09:15")).toBe("2026-12-23T09:15:00");
        expect(parsePrivat24DateTime(undefined, "23.12.2026")).toBe("2026-12-23T00:00:00");
    });

    it("validates statement date ranges", () => {
        expect(resolveStatementPeriod("2026-12-01", "2026-12-23")).toEqual({
            startDate: "2026-12-01",
            endDate: "2026-12-23",
        });

        expect(() => resolveStatementPeriod("2026-12-23", "2026-12-01")).toThrow(BadRequestException);
        expect(() => resolveStatementPeriod("2024-01-01", "2026-12-23")).toThrow(BadRequestException);
        expect(() => resolveStatementPeriod("2026-02-31", "2026-03-01")).toThrow(BadRequestException);
    });

    it("normalizes and validates Ukrainian IBAN", () => {
        const valid = "UA 21 305299 00000 26007233566001";
        expect(normalizeOptionalIban(valid)).toBe("UA213052990000026007233566001");
        expect(normalizeOptionalIban("   ")).toBeUndefined();
        expect(() => normalizeOptionalIban("DE89370400440532013000")).toThrow(BadRequestException);
    });
});
