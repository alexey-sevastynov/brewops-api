export const mailVerificationTypes = {
    verification: "verification",
    passwordReset: "password-reset",
} as const;

export type MailVerificationType = (typeof mailVerificationTypes)[keyof typeof mailVerificationTypes];
