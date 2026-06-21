import { IsString, IsOptional, IsUUID, MaxLength, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBoardDto {
  @ApiProperty({ example: 'My Whiteboard' })
  @IsString()
  @MaxLength(500)
  title!: string;

  @ApiPropertyOptional({ example: 'A collaborative whiteboard for brainstorming' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  folderId?: string;

  @ApiPropertyOptional({ enum: ['private', 'public', 'password-protected', 'organization'] })
  @IsOptional()
  @IsEnum(['private', 'public', 'password-protected', 'organization'])
  visibility?: string;
}
