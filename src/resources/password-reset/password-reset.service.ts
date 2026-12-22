import { Injectable, Logger } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import * as bcrypt from "bcryptjs";
import { User } from "../../resources/user/user-schema";
import { MailVerification } from "../../resources/mail-verification/mail-verification-schema";
import { MailVerificationService } from "../../resources/mail-verification/mail-verification.service";
import { mailVerificationTypes } from "../../resources/mail-verification/enums/mail-verification-type";
import { PasswordActionResponse } from "./types/passport-action-response";

interface ResetTokenPayload {
    sub: string;
    email: string;
    type: typeof mailVerificationTypes.passwordReset;
}

const genericRequestMessage = "If an account with this email exists, a password reset link has been sent.";
const invalidTokenMessage = "The reset link is invalid or has expired. Please request a new one.";
const successResetMessage = "Password updated successfully!";

@Injectable()
export class PasswordResetService {
    private readonly logger = new Logger(PasswordResetService.name);

    constructor(
        private readonly jwtService: JwtService,
        private readonly mailVerificationService: MailVerificationService,
        @InjectModel(User.name) private readonly userModel: Model<User>,
        @InjectModel(MailVerification.name) private readonly verificationModel: Model<MailVerification>,
    ) {}

    async requestResetPassword(email: string): Promise<PasswordActionResponse> {
        const normalizedEmail = email.toLowerCase().trim();

        try {
            const user = await this.userModel.findOne({ email: normalizedEmail });

            if (user) {
                const token = this.signResetToken(String(user._id), user.email);
                await this.mailVerificationService.sendPasswordResetEmail(user.email, token, user._id);
            }
        } catch (error) {
            this.logger.error("Failed to process password reset request", error);
        }

        // Always return the same response so the endpoint cannot be used to enumerate accounts.
        return this.createSuccessResponse(genericRequestMessage);
    }

    async confirmResetPassword(token: string, newPassword: string): Promise<PasswordActionResponse> {
        let payload: ResetTokenPayload;

        try {
            payload = this.verifyResetToken(token);
        } catch {
            return this.createFailureResponse(invalidTokenMessage);
        }

        if (payload.type !== mailVerificationTypes.passwordReset || !payload.sub) {
            return this.createFailureResponse(invalidTokenMessage);
        }

        // Atomically consume the stored record so the token can be used only once.
        const record = await this.verificationModel.findOneAndDelete({
            token,
            userId: payload.sub,
            type: mailVerificationTypes.passwordReset,
        });

        if (!record) {
            return this.createFailureResponse(invalidTokenMessage);
        }

        try {
            const passwordHash = await bcrypt.hash(newPassword, 10);
            const updated = await this.userModel.findByIdAndUpdate(payload.sub, { password: passwordHash });

            if (!updated) {
                return this.createFailureResponse(invalidTokenMessage);
            }

            return this.createSuccessResponse(successResetMessage);
        } catch (error) {
            this.logger.error("Failed to update password after reset confirmation", error);

            return this.createFailureResponse("Failed to reset password");
        }
    }

    private verifyResetToken(token: string): ResetTokenPayload {
        return this.jwtService.verify<ResetTokenPayload>(token);
    }

    private signResetToken(userId: string, email: string) {
        const payload: ResetTokenPayload = {
            sub: userId,
            email,
            type: mailVerificationTypes.passwordReset,
        };

        return this.jwtService.sign(payload);
    }

    private createSuccessResponse(message: string): PasswordActionResponse {
        return {
            success: true,
            notificationMessage: message,
        };
    }

    private createFailureResponse(message: string): PasswordActionResponse {
        return {
            success: false,
            notificationMessage: message,
        };
    }
}
