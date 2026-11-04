import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseInterceptors,
  UploadedFiles,
  BadRequestException,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { PodcastService } from './podcast.service.js';

@Controller('podcast')
export class PodcastController {
  constructor(private readonly podcastService: PodcastService) {}

  @Get()
  async getAllLessons() {
    const lessons = await this.podcastService.getAllLessons();
    return {
      success: true,
      data: lessons,
    };
  }

  @Get(':id')
  async getLessonById(@Param('id') id: string) {
    const lesson = await this.podcastService.getLessonById(id);
    return {
      success: true,
      data: lesson,
    };
  }

  @Post('upload')
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'audio', maxCount: 1 },
      { name: 'transcript', maxCount: 1 },
      { name: 'thumbnail', maxCount: 1 },
    ]),
  )
  async uploadLesson(
    @UploadedFiles()
    files: {
      audio?: any[];
      transcript?: any[];
      thumbnail?: any[];
    },
    @Body('title') title?: string,
    @Body('vietnameseTitle') vietnameseTitle?: string,
    @Body('level') level?: string,
    @Body('category') category?: string,
    @Body('description') description?: string,
    @Body('autoTranslate') autoTranslate?: string,
  ) {
    const audioFile = files?.audio?.[0];
    const transcriptFile = files?.transcript?.[0];
    const thumbnailFile = files?.thumbnail?.[0];

    if (!audioFile) {
      throw new BadRequestException('Vui lòng chọn file âm thanh (.mp3, .wav, .m4a)');
    }
    if (!transcriptFile) {
      throw new BadRequestException('Vui lòng chọn file transcript (.json)');
    }

    const savedLesson = await this.podcastService.createLessonFromUpload(
      audioFile,
      transcriptFile,
      thumbnailFile,
      {
        title,
        vietnameseTitle,
        level,
        category,
        description,
        autoTranslate: autoTranslate === 'true' || autoTranslate === '1',
      },
    );

    return {
      success: true,
      message: 'Tải lên bài podcast thành công!',
      data: savedLesson,
    };
  }

  @Delete(':id')
  async deleteLesson(@Param('id') id: string) {
    return this.podcastService.deleteLesson(id);
  }
}
