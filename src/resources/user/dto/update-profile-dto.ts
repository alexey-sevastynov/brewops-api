import { ApiProperty } from "@nestjs/swagger";
import { IsOptional, IsPhoneNumber, IsString, IsStrongPassword, Length } from "class-validator";
import {
    firstNameApiProps,
    lastNameApiProps,
    passwordApiProps,
    phoneNumberApiProps,
    userNameApiProps,
} from "../constants/user-api-props";
import { userValidation } from "../constants/user-validation";

export class UpdateProfileDto {
    @ApiProperty({ ...userNameApiProps, required: false })
    @IsOptional()
    @IsString()
    @Length(userValidation.userName.minLength, userValidation.userName.maxLength)
    userName?: string;

    @ApiProperty({ ...passwordApiProps, required: false })
    @IsOptional()
    @IsStrongPassword()
    @Length(userValidation.password.minLength, userValidation.password.maxLength)
    password?: string;

    @ApiProperty(firstNameApiProps)
    @IsOptional()
    @IsString()
    @Length(userValidation.firstName.minLength, userValidation.firstName.maxLength)
    firstName?: string;

    @ApiProperty(lastNameApiProps)
    @IsOptional()
    @IsString()
    @Length(userValidation.lastName.minLength, userValidation.lastName.maxLength)
    lastName?: string;

    @ApiProperty(phoneNumberApiProps)
    @IsOptional()
    @IsPhoneNumber("UA")
    phoneNumber?: string;
}
