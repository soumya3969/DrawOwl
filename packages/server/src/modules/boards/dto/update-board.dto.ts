import { IsString, IsOptional, IsUUID, IsEnum, IsObject, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateBoardDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  folderId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  content?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;

  @ApiPropertyOptional({ enum: ['private', 'public', 'password-protected', 'organization'] })
  @IsOptional()
  @IsEnum(['private', 'public', 'password-protected', 'organization'])
  visibility?: string;

  @ApiPropertyOptional({ enum: ['active', 'archived', 'deleted'] })
  @IsOptional()
  @IsEnum(['active', 'archived', 'deleted'])
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  tags?: string[];
}
