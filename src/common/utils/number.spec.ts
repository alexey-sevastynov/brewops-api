import { formatNumber, formatNumberFixed, roundToPrecision, toNumber } from "./number";

describe("roundToPrecision", () => {
    it("removes floating point artifacts", () => {
        expect(roundToPrecision(26.83 - 26.89)).toBe(-0.06);
        expect(roundToPrecision(88.82 - 88.86)).toBe(-0.04);
    });

    it("rounds to custom decimals", () => {
        expect(roundToPrecision(5.555, 1)).toBe(5.6);
    });
});

describe("formatNumberFixed", () => {
    it("formats with fixed two decimals and comma separator", () => {
        expect(formatNumberFixed(29.4)).toBe("29,40");
        expect(formatNumberFixed(5.59)).toBe("5,59");
    });
});

describe("formatNumber", () => {
    it("rounds to zero decimals by default", () => {
        expect(formatNumber(29.4)).toBe("29");
        expect(formatNumber(88.86)).toBe("89");
    });

    it("formats with custom decimals without trailing zeros", () => {
        expect(formatNumber(29.4, 2)).toBe("29,4");
        expect(formatNumber(88.86, 2)).toBe("88,86");
    });
});

describe("toNumber", () => {
    it("converts numeric strings to numbers", () => {
        expect(toNumber("5.57")).toBe(5.57);
        expect(toNumber(0)).toBe(0);
    });

    it("returns undefined for empty or invalid values", () => {
        expect(toNumber("")).toBeUndefined();
        expect(toNumber(undefined)).toBeUndefined();
        expect(toNumber("not-a-number")).toBeUndefined();
    });
});
