import { IsNotEmpty, IsString, MaxLength } from "class-validator";

export class SendTableAnalysisTelegramDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(8000)
    text!: string;
}
