import { Resend } from "resend";
import { createTransport } from "nodemailer";
import { envKeys } from "../../common/enums/infra/env-key";
import { getRequiredEnv } from "../../common/utils/infra/env-functions";
import { mailProviders } from "./constants/mail-providers";

interface MailOptions {
    to: string;
    subject: string;
    html: string;
    from?: string;
}

function getGmailSmtpConfig() {
    return {
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: {
            user: getRequiredEnv(envKeys.nodeMailerUser),
            pass: getRequiredEnv(envKeys.nodeMailerPassword),
        },
    } as const;
}

function getResendClient() {
    return new Resend(getRequiredEnv(envKeys.resendApiKey));
}

async function sendMailWithNodemailer({ to, subject, html, from }: MailOptions) {
    const transporter = createTransport(getGmailSmtpConfig());

    return transporter.sendMail({ to, subject, html, from: from ?? getRequiredEnv(envKeys.nodeMailerUser) });
}

async function sendMailWithResend({ to, subject, html, from }: MailOptions) {
    const resendClient = getResendClient();

    return resendClient.emails.send({
        from: from ?? getRequiredEnv(envKeys.resendFromEmail),
        to,
        subject,
        html,
    });
}

export async function sendMail(options: MailOptions) {
    const mailProvider = getRequiredEnv(envKeys.mailProvider);

    if (mailProvider === mailProviders.nodemailer) {
        return sendMailWithNodemailer(options);
    }

    return sendMailWithResend(options);
}
