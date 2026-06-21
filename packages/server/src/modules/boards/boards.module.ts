import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Board } from './entities/board.entity';
import { BoardVersion } from './entities/board-version.entity';
import { Collaborator } from './entities/collaborator.entity';
import { Workspace } from '../workspaces/entities/workspace.entity';
import { BoardsService } from './boards.service';
import { BoardsController } from './boards.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Board, BoardVersion, Collaborator, Workspace]),
  ],
  controllers: [BoardsController],
  providers: [BoardsService],
  exports: [BoardsService],
})
export class BoardsModule {}
