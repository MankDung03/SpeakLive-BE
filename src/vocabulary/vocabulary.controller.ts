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
import { VocabularyService } from './vocabulary.service.js';

interface MulterFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Controller('vocabulary')
export class VocabularyController {
  constructor(private readonly vocabularyService: VocabularyService) {}

  @Get('sets')
  getAllSets() {
    return {
      success: true,
      data: this.vocabularyService.getAllSets()
    };
  }

  @Get('sets/:id')
  getSetById(@Param('id') id: string) {
    return {
      success: true,
      data: this.vocabularyService.getSetById(id)
    };
  }

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  uploadFile(
    @UploadedFile() file: MulterFile,
    @Body('title') title?: string,
    @Body('description') description?: string
  ) {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn file để upload.');
    }
    const result = this.vocabularyService.parseAndSaveFile(file, title, description);
    return {
      success: true,
      message: 'Tải lên bộ từ vựng thành công!',
      data: result
    };
  }

  @Delete('sets/:id')
  deleteSet(@Param('id') id: string) {
    this.vocabularyService.deleteSet(id);
    return {
      success: true,
      message: 'Đã xóa bộ từ vựng thành công.'
    };
  }
}
