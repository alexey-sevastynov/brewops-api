import "reflect-metadata";
import { Types, type Model } from "mongoose";
import { MailVerificationService } from "./mail-verification.service";
import type { MailVerification } from "./mail-verification-schema";
import type { User } from "../user/user-schema";
import { mailVerificationTypes } from "./enums/mail-verification-type";
import { sendMail } from "./mail-service";

jest.mock("./mail-service", () => ({
    sendMail: jest.fn().mockResolvedValue(undefined),
}));

const userId = new Types.ObjectId("64b7f0c2a1b2c3d4e5f60718");

function createService(record: unknown = null) {
    const verificationModel = {
        create: jest.fn().mockResolvedValue({}),
        findOneAndDelete: jest.fn().mockResolvedValue(record),
    };
    const userModel = {
        findByIdAndUpdate: jest.fn().mockResolvedValue({}),
    };
    const service = new MailVerificationService(
        verificationModel as unknown as Model<MailVerification>,
        userModel as unknown as Model<User>,
    );

    return { service, verificationModel, userModel };
}

describe("MailVerificationService", () => {
    beforeEach(() => {
        (sendMail as jest.Mock).mockClear();
    });

    it("stores verification tokens with the verification type", async () => {
        const { service, verificationModel } = createService();

        const token = await service.sendVerificationEmail("user@example.com", userId);

        expect(verificationModel.create).toHaveBeenCalledWith({
            userId: userId.toString(),
            token,
            type: mailVerificationTypes.verification,
        });
    });

    it("stores password-reset tokens with the password-reset type", async () => {
        const { service, verificationModel } = createService();

        await service.sendPasswordResetEmail("user@example.com", "reset-token", userId);

        expect(verificationModel.create).toHaveBeenCalledWith({
            userId: userId.toString(),
            token: "reset-token",
            type: mailVerificationTypes.passwordReset,
        });
    });

    it("confirms only verification tokens and marks the user as verified", async () => {
        const { service, verificationModel, userModel } = createService({
            userId: userId.toString(),
            token: "verify-token",
        });

        const result = await service.confirmToken("verify-token");

        expect(result).toBe(true);
        expect(verificationModel.findOneAndDelete).toHaveBeenCalledWith({
            token: "verify-token",
            type: mailVerificationTypes.verification,
        });
        expect(userModel.findByIdAndUpdate).toHaveBeenCalledWith(userId.toString(), { isVerified: true });
    });

    it("does not accept a password-reset token as an email verification token", async () => {
        const { service, userModel } = createService(null);

        const result = await service.confirmToken("reset-token");

        expect(result).toBe(false);
        expect(userModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });
});
