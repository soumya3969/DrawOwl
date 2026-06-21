import { IsString, IsOptional, IsEnum, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateVisibilityDto {
  @ApiProperty({ enum: ['private', 'public', 'password-protected', 'organization'] })
  @IsEnum(['private', 'public', 'password-protected', 'organization'])
  visibility!: string;

  @ApiPropertyOptional({ example: 'mypassword' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  password?: string;
}
