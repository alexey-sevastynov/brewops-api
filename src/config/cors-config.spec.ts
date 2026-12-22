import { corsConfig, isCorsOriginAllowed } from "./cors-config";
import { origins } from "../common/constants/network/origins";

describe("CORS configuration", () => {
    it("allows only the whitelisted origins", () => {
        expect(isCorsOriginAllowed(origins.localHost())).toBe(true);
        expect(isCorsOriginAllowed(origins.localHost(3228))).toBe(true);
        expect(isCorsOriginAllowed(origins.vercel)).toBe(true);
    });

    it("rejects arbitrary vercel preview subdomains and malformed origins", () => {
        expect(isCorsOriginAllowed("https://evil.vercel.app")).toBe(false);
        expect(isCorsOriginAllowed("https://brewops-saas.vercel.app.evil.com")).toBe(false);
        expect(isCorsOriginAllowed("not-a-url")).toBe(false);
    });

    it("uses the whitelist as the Nest CORS origin", () => {
        expect(corsConfig.origin).toEqual([origins.localHost(), origins.localHost(3228), origins.vercel]);
    });
});
