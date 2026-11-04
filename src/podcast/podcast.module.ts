import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PodcastLessonEntity } from './podcast-lesson.entity.js';
import { PodcastSentenceEntity } from './podcast-sentence.entity.js';
import { PodcastService } from './podcast.service.js';
import { PodcastController } from './podcast.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([PodcastLessonEntity, PodcastSentenceEntity]),
  ],
  controllers: [PodcastController],
  providers: [PodcastService],
  exports: [PodcastService],
})
export class PodcastModule {}
