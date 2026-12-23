import { IsBoolean, IsNotEmpty, IsOptional, IsString, Length, Matches, MaxLength } from "class-validator";

export class CreateCoffeeShopDto {
    @IsNotEmpty()
    @IsString()
    @Length(1, 100)
    name!: string;

    @IsOptional()
    @IsString()
    description?: string;

    @IsOptional()
    @IsString()
    address?: string;

    @IsOptional()
    @IsBoolean()
    isActive?: boolean;

    @IsOptional()
    @IsString()
    workStartDate?: string;

    @IsOptional()
    @IsString()
    workEndDate?: string;

    @IsOptional()
    @IsString()
    telegramChatId?: string;

    @IsOptional()
    @IsString()
    kavappEmail?: string;

    @IsOptional()
    @IsString()
    kavappPassword?: string;

    @IsOptional()
    @IsString()
    kavappPointId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(512)
    privat24ClientId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(2048)
    privat24Token?: string;

    @IsOptional()
    @IsString()
    @Matches(/^$|^(?:\s*UA(?:\s*\d){27}\s*)$/i, {
        message: "privat24Iban must be a valid Ukrainian IBAN (UA + 27 digits)",
    })
    privat24Iban?: string;
}
