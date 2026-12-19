import { Logger } from "@nestjs/common";
import { KavappLogService } from "./kavapp-log.service";

describe("KavappLogService", () => {
    let logErrorSpy: jest.SpyInstance;

    beforeEach(() => {
        logErrorSpy = jest.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    });

    afterEach(() => {
        logErrorSpy.mockRestore();
    });

    it("logs contract changed message with endpoint and problems", () => {
        const logService = new KavappLogService();

        logService.logContractChanged("/primecostonsalepoint/1", [
            "drinks: expected array",
            "drinks[0].cost: expected number",
        ]);

        expect(logErrorSpy).toHaveBeenCalledWith(
            [
                "Kavapp response format changed: /primecostonsalepoint/1",
                "• drinks: expected array",
                "• drinks[0].cost: expected number",
            ].join("\n"),
        );
    });

    it("logs request failed message with endpoint and error text", () => {
        const logService = new KavappLogService();

        logService.logRequestFailed("/nowreport/1", new Error("Request timeout"));

        expect(logErrorSpy).toHaveBeenCalledWith("Kavapp request failed: /nowreport/1: Request timeout");
    });

    it("logs non-error request failure value", () => {
        const logService = new KavappLogService();

        logService.logRequestFailed("/nowreport/1", "unexpected failure");

        expect(logErrorSpy).toHaveBeenCalledWith("Kavapp request failed: /nowreport/1: unexpected failure");
    });
});
