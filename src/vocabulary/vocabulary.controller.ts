import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseInterceptors,
  UploadedFile,
  BadRequestException
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { VocabularyService, UploadedFileItem } from './vocabulary.service.js';

@Controller('vocabulary')
export class VocabularyController {
  constructor(private readonly vocabularyService: VocabularyService) {}

  @Get('sets')
  async getAllSets() {
    const sets = await this.vocabularyService.getAllSets();
    return {
      success: true,
      data: sets
    };
  }

  @Get('sets/:id')
  async getSetById(@Param('id') id: string) {
    const set = await this.vocabularyService.getSetById(id);
    return {
      success: true,
      data: set
    };
  }

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(
    @UploadedFile() file: any,
    @Body('title') title?: string,
    @Body('description') description?: string
  ) {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn file để upload.');
    }
    const result = await this.vocabularyService.parseAndSaveFile(file, title, description);
    return {
      success: true,
      message: 'Tải lên bộ từ vựng thành công!',
      data: result
    };
  }

  @Delete('sets/:id')
  async deleteSet(@Param('id') id: string) {
    await this.vocabularyService.deleteSet(id);
    return {
      success: true,
      message: 'Đã xóa bộ từ vựng thành công.'
    };
  }
}
