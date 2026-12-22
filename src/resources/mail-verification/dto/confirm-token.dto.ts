import { IsNotEmpty, IsString, MaxLength } from "class-validator";

export class ConfirmTokenDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    token!: string;
}
