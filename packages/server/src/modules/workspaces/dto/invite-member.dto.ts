import { IsUUID, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InviteMemberDto {
  @ApiProperty({ example: 'user-uuid' })
  @IsUUID()
  userId!: string;

  @ApiPropertyOptional({ enum: ['admin', 'member', 'guest'], default: 'member' })
  @IsOptional()
  @IsEnum(['admin', 'member', 'guest'])
  role?: string;
}
