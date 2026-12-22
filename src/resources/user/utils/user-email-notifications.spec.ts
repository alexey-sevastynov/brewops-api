import {
    sendAdminUserCreatedNotification,
    sendAdminUserDeletedNotification,
} from "./user-email-notifications";
import { sendMail } from "../../../resources/mail-verification/mail-service";

jest.mock("../../../resources/mail-verification/mail-service", () => ({
    sendMail: jest.fn().mockResolvedValue(undefined),
}));

function getSentHtml(): string {
    const calls = (sendMail as jest.Mock).mock.calls as Array<[{ html: string }]>;

    return calls[0][0].html;
}

describe("admin user email notifications", () => {
    beforeEach(() => {
        process.env.NODEMAILER_USER = "admin@example.com";
        (sendMail as jest.Mock).mockClear();
    });

    it("escapes HTML in the created-user notification", async () => {
        await sendAdminUserCreatedNotification({
            email: "<b>evil@example.com</b>",
            userName: "<script>alert(1)</script>",
            userId: "user-1",
            firstName: "<img src=x onerror=alert(1)>",
            lastName: "Doe",
            phoneNumber: '"+380000000000"',
        });

        const html = getSentHtml();

        expect(html).not.toContain("<script>alert(1)</script>");
        expect(html).not.toContain("<b>evil@example.com</b>");
        expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
        expect(html).toContain("&lt;b&gt;evil@example.com&lt;/b&gt;");
        expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
        expect(html).toContain("&quot;+380000000000&quot;");
    });

    it("escapes HTML in the deleted-user notification", async () => {
        await sendAdminUserDeletedNotification({
            email: "<i>gone@example.com</i>",
            userName: "a&b",
            userId: "user-1",
            workspacesCount: 2,
        });

        const html = getSentHtml();

        expect(html).not.toContain("<i>gone@example.com</i>");
        expect(html).toContain("&lt;i&gt;gone@example.com&lt;/i&gt;");
        expect(html).toContain("a&amp;b");
    });
});
