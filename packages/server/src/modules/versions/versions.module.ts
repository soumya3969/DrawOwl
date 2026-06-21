import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BoardVersion } from '../boards/entities/board-version.entity';
import { Board } from '../boards/entities/board.entity';
import { VersionsService } from './versions.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([BoardVersion, Board]),
  ],
  providers: [VersionsService],
  exports: [VersionsService],
})
export class VersionsModule {}
