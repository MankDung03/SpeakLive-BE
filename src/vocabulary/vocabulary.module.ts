import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VocabularyController } from './vocabulary.controller.js';
import { VocabularyService } from './vocabulary.service.js';
import { VocabularySetEntity } from './vocabulary-set.entity.js';
import { WordEntity } from './word.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([VocabularySetEntity, WordEntity])],
  controllers: [VocabularyController],
  providers: [VocabularyService],
  exports: [VocabularyService, TypeOrmModule],
})
export class VocabularyModule {}
