import { IsDate, IsNumber, IsOptional, IsMongoId, IsString, MaxLength } from "class-validator";
import { Type } from "class-transformer";
import { dailyReportDescriptionMaxLength } from "../constants/daily-report";

export class CreateDailyReportDto {
    @IsDate()
    @Type(() => Date)
    date!: Date;

    @IsNumber()
    cashRevenue!: number;

    @IsNumber()
    terminalRevenue!: number;

    @IsMongoId()
    employee!: string;

    @IsNumber()
    costOfGoods!: number;

    @IsNumber()
    productWriteOffs!: number;

    @IsOptional()
    @IsNumber()
    employeeBonus?: number;

    @IsOptional()
    @IsString()
    @MaxLength(dailyReportDescriptionMaxLength)
    description?: string;
}
