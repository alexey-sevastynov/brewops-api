import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsNotEmpty, IsString, IsStrongPassword, MaxLength } from "class-validator";
import { emailApiProps, newPasswordApiProps, tokenApiProps } from "../constants/password-reset-api-property";

export class RequestResetDto {
    @ApiProperty(emailApiProps)
    @IsEmail()
    email: string;
}

export class ResetPasswordDto {
    @ApiProperty(tokenApiProps)
    @IsString()
    @IsNotEmpty()
    @MaxLength(1000)
    token: string;

    @ApiProperty(newPasswordApiProps)
    @IsStrongPassword()
    @IsNotEmpty()
    newPassword: string;
}
