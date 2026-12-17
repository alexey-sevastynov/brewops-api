import { Type } from "class-transformer";
import {
    ArrayMaxSize,
    IsArray,
    IsInt,
    IsNotEmpty,
    IsObject,
    IsOptional,
    IsString,
    MaxLength,
    Min,
    ValidateIf,
    ValidateNested,
} from "class-validator";
import { tableAnalysisLimits } from "../constants/table-analysis-labels";

export class TableAnalysisColumnDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    label!: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    type?: string;
}

export class AnalyzeTableDto {
    @ValidateIf((dto: AnalyzeTableDto) => !dto.presetId)
    @IsString()
    @IsNotEmpty()
    @MaxLength(1000)
    prompt?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    presetId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    profileKey?: string;

    @IsOptional()
    @IsString()
    @MaxLength(200)
    tableTitle?: string;

    @IsArray()
    @ArrayMaxSize(100)
    @ValidateNested({ each: true })
    @Type(() => TableAnalysisColumnDto)
    columns!: TableAnalysisColumnDto[];

    @IsArray()
    @ArrayMaxSize(tableAnalysisLimits.maxRows)
    @IsObject({ each: true })
    rows!: Record<string, unknown>[];

    @IsOptional()
    @IsInt()
    @Min(0)
    totalRows?: number;
}
