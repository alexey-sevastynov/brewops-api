import "reflect-metadata";
import { BadRequestException, ValidationPipe } from "@nestjs/common";
import { ConfirmTokenDto } from "../../resources/mail-verification/dto/confirm-token.dto";
import { PartialUpdateTaskDto } from "../../resources/task/dto/partial-update-task-dto";
import { UpdateTaskDto } from "../../resources/task/dto/update-task-dto";
import { SignInDto } from "../../resources/auth/dto/sign-in-dto";

const globalPipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true });

function metadataFor(metatype: new () => unknown) {
    return {
        type: "body" as const,
        metatype,
        data: undefined,
    };
}

describe("Global ValidationPipe configuration", () => {
    it("rejects a NoSQL operator instead of a token string", async () => {
        await expect(
            globalPipe.transform({ token: { $ne: null } }, metadataFor(ConfirmTokenDto)),
        ).rejects.toBeInstanceOf(BadRequestException);
    });

    it("accepts a valid token payload", async () => {
        const result = (await globalPipe.transform(
            { token: "verify-token" },
            metadataFor(ConfirmTokenDto),
        )) as ConfirmTokenDto;

        expect(result).toEqual({ token: "verify-token" });
    });

    it("strips unknown fields from validated DTOs", async () => {
        const whitelistOnlyPipe = new ValidationPipe({ whitelist: true });
        const result = (await whitelistOnlyPipe.transform(
            { email: "user@example.com", password: "secret", role: "admin" },
            metadataFor(SignInDto),
        )) as SignInDto;

        expect(result).toEqual({ email: "user@example.com", password: "secret" });
    });

    it("rejects requests with unknown fields", async () => {
        await expect(
            globalPipe.transform({ token: "verify-token", extra: true }, metadataFor(ConfirmTokenDto)),
        ).rejects.toBeInstanceOf(BadRequestException);
    });

    it("validates the PATCH /tasks DTO as a real class", async () => {
        expect(PartialUpdateTaskDto).not.toBe(UpdateTaskDto);

        const result = (await globalPipe.transform(
            { title: "Updated title" },
            metadataFor(PartialUpdateTaskDto),
        )) as PartialUpdateTaskDto;

        expect(result).toEqual({ title: "Updated title" });
    });

    it("rejects invalid fields on the PATCH /tasks DTO", async () => {
        await expect(
            globalPipe.transform({ status: "not-a-status" }, metadataFor(PartialUpdateTaskDto)),
        ).rejects.toBeInstanceOf(BadRequestException);
    });
});
