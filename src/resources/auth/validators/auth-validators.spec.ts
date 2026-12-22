import { UnauthorizedException } from "@nestjs/common";
import * as bcrypt from "bcryptjs";
import { verifyUserCredentials } from "./auth-validators";
import { errorMessages } from "../../../common/constants/error-messages";
import type { User } from "../../user/user-schema";
import type { WithObjectId } from "../../../common/types/with-object-id";

jest.mock("bcryptjs", () => ({
    compare: jest.fn(),
}));

const user = {
    _id: "64b7f0c2a1b2c3d4e5f60718",
    email: "user@example.com",
    password: "hashed-password",
} as unknown as User & WithObjectId;

describe("verifyUserCredentials", () => {
    beforeEach(() => {
        (bcrypt.compare as jest.Mock).mockReset();
    });

    it("throws the same error for an unknown email and a wrong password", async () => {
        await expect(verifyUserCredentials(null, "any-password")).rejects.toMatchObject({
            message: errorMessages.invalidCredentials,
        });

        (bcrypt.compare as jest.Mock).mockResolvedValue(false);

        const error = await verifyUserCredentials(user, "wrong-password").catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(UnauthorizedException);
        expect((error as UnauthorizedException).message).toBe(errorMessages.invalidCredentials);
    });

    it("returns the user when the password matches", async () => {
        (bcrypt.compare as jest.Mock).mockResolvedValue(true);

        await expect(verifyUserCredentials(user, "correct-password")).resolves.toBe(user);
    });
});
