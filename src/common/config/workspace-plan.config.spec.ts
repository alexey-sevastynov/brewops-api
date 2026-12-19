import { workspacePlanKeys } from "../../resources/workspace/enums/workspace-plan-key";
import { getWorkspacePlanLimits } from "./workspace-plan.config";

describe("getWorkspacePlanLimits", () => {
    it("disables kavapp integration for free plan", () => {
        const limits = getWorkspacePlanLimits(workspacePlanKeys.free);

        expect(limits.allowKavappIntegration).toBe(false);
        expect(limits.allowTelegramIntegration).toBe(false);
    });

    it("allows kavapp integration for paid plans", () => {
        expect(getWorkspacePlanLimits(workspacePlanKeys.pro).allowKavappIntegration).toBe(true);
        expect(getWorkspacePlanLimits(workspacePlanKeys.business).allowKavappIntegration).toBe(true);
    });
});
