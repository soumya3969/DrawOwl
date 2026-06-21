import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { Attachment } from './entities/attachment.entity';
import { Board } from '../boards/entities/board.entity';
import { StorageService } from './storage.service';
import { AttachmentsService } from './attachments.service';
import { AttachmentsController } from './attachments.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Attachment, Board]),
    ConfigModule,
  ],
  controllers: [AttachmentsController],
  providers: [StorageService, AttachmentsService],
  exports: [StorageService, AttachmentsService],
})
export class AttachmentsModule {}
