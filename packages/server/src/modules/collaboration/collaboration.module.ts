import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Board } from '../boards/entities/board.entity';
import { Collaborator } from '../boards/entities/collaborator.entity';
import { CollaborationGateway } from './collaboration.gateway';

@Module({
  imports: [
    TypeOrmModule.forFeature([Board, Collaborator]),
  ],
  providers: [CollaborationGateway],
  exports: [CollaborationGateway],
})
export class CollaborationModule {}
