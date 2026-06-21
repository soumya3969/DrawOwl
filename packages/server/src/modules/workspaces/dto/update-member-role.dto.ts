import { IsUUID, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateMemberRoleDto {
  @ApiProperty()
  @IsUUID()
  userId!: string;

  @ApiProperty({ enum: ['owner', 'admin', 'member', 'guest'] })
  @IsEnum(['owner', 'admin', 'member', 'guest'])
  role!: string;
}
