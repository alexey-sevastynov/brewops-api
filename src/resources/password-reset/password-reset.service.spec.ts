import "reflect-metadata";
import { Types, type Model } from "mongoose";
import type { JwtService } from "@nestjs/jwt";
import { PasswordResetService } from "./password-reset.service";
import type { User } from "../user/user-schema";
import type { MailVerification } from "../mail-verification/mail-verification-schema";
import type { MailVerificationService } from "../mail-verification/mail-verification.service";
import { mailVerificationTypes } from "../mail-verification/enums/mail-verification-type";

interface UserFixture {
    _id: Types.ObjectId;
    email: string;
}

interface VerificationRecordFixture {
    _id: Types.ObjectId;
    userId: string;
    token: string;
    type: string;
}

const userId = new Types.ObjectId("64b7f0c2a1b2c3d4e5f60718");
const user: UserFixture = { _id: userId, email: "user@example.com" };

function createService(
    options: { user?: UserFixture | null; record?: VerificationRecordFixture | null } = {},
) {
    const userModel = {
        findOne: jest.fn().mockResolvedValue(options.user === undefined ? user : options.user),
        findByIdAndUpdate: jest.fn().mockResolvedValue({ _id: userId }),
    };
    const verificationModel = {
        findOneAndDelete: jest.fn().mockResolvedValue(
            options.record === undefined
                ? {
                      _id: new Types.ObjectId(),
                      userId: userId.toString(),
                      token: "reset-token",
                      type: mailVerificationTypes.passwordReset,
                  }
                : options.record,
        ),
    };
    const mailVerificationService = {
        sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
    };
    const jwtService = {
        sign: jest.fn().mockReturnValue("reset-token"),
        verify: jest.fn().mockReturnValue({
            sub: userId.toString(),
            email: user.email,
            type: mailVerificationTypes.passwordReset,
        }),
    };
    const service = new PasswordResetService(
        jwtService as unknown as JwtService,
        mailVerificationService as unknown as MailVerificationService,
        userModel as unknown as Model<User>,
        verificationModel as unknown as Model<MailVerification>,
    );

    return { service, userModel, verificationModel, mailVerificationService, jwtService };
}

describe("PasswordResetService.requestResetPassword", () => {
    it("returns the same generic response for an existing user and sends a typed reset token", async () => {
        const { service, jwtService, mailVerificationService } = createService();

        const response = await service.requestResetPassword("User@Example.com");

        expect(response.success).toBe(true);
        expect(jwtService.sign).toHaveBeenCalledWith({
            sub: userId.toString(),
            email: user.email,
            type: mailVerificationTypes.passwordReset,
        });
        expect(mailVerificationService.sendPasswordResetEmail).toHaveBeenCalledWith(
            user.email,
            "reset-token",
            userId,
        );
    });

    it("returns the same generic response for an unknown email and sends nothing", async () => {
        const existing = await createService().service.requestResetPassword("user@example.com");
        const { service, mailVerificationService } = createService({ user: null });

        const missing = await service.requestResetPassword("unknown@example.com");

        expect(missing).toEqual(existing);
        expect(mailVerificationService.sendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it("does not leak mail errors and still returns the generic response", async () => {
        const { service, mailVerificationService } = createService();
        mailVerificationService.sendPasswordResetEmail.mockRejectedValue(new Error("smtp down"));

        const response = await service.requestResetPassword("user@example.com");

        expect(response.success).toBe(true);
    });
});

describe("PasswordResetService.confirmResetPassword", () => {
    it("consumes a matching reset record and updates the password hash", async () => {
        const { service, verificationModel, userModel } = createService();

        const response = await service.confirmResetPassword("reset-token", "NewStrongPass1!");

        expect(response.success).toBe(true);
        expect(verificationModel.findOneAndDelete).toHaveBeenCalledWith({
            token: "reset-token",
            userId: userId.toString(),
            type: mailVerificationTypes.passwordReset,
        });
        expect(userModel.findByIdAndUpdate).toHaveBeenCalledWith(userId.toString(), {
            password: expect.any(String) as string,
        });
        const [, update] = userModel.findByIdAndUpdate.mock.calls[0] as [string, { password: string }];
        expect(update.password).not.toBe("NewStrongPass1!");
    });

    it("rejects a token that is not a password-reset token", async () => {
        const { service, jwtService, verificationModel, userModel } = createService();
        jwtService.verify.mockReturnValue({ id: userId.toString() });

        const response = await service.confirmResetPassword("login-token", "NewStrongPass1!");

        expect(response.success).toBe(false);
        expect(verificationModel.findOneAndDelete).not.toHaveBeenCalled();
        expect(userModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it("rejects an invalid or expired token", async () => {
        const { service, jwtService, verificationModel } = createService();
        jwtService.verify.mockImplementation(() => {
            throw new Error("jwt expired");
        });

        const response = await service.confirmResetPassword("expired-token", "NewStrongPass1!");

        expect(response.success).toBe(false);
        expect(verificationModel.findOneAndDelete).not.toHaveBeenCalled();
    });

    it("rejects a reused token when the stored record is already consumed", async () => {
        const { service, userModel } = createService({ record: null });

        const response = await service.confirmResetPassword("reset-token", "NewStrongPass1!");

        expect(response.success).toBe(false);
        expect(userModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it("fails when the user no longer exists", async () => {
        const { service, userModel } = createService();
        userModel.findByIdAndUpdate.mockResolvedValue(null);

        const response = await service.confirmResetPassword("reset-token", "NewStrongPass1!");

        expect(response.success).toBe(false);
    });
});
