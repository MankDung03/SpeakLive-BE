import { Controller, Post, Body } from '@nestjs/common';
import { PronunciationService } from './pronunciation.service.js';
import { AssessPronunciationDto } from './dto/assess-pronunciation.dto.js';

@Controller('api/pronunciation')
export class PronunciationController {
  constructor(private readonly pronunciationService: PronunciationService) {}

  @Post('assess')
  async assessPronunciation(@Body() dto: AssessPronunciationDto) {
    const result = await this.pronunciationService.assessPronunciation(dto);
    return {
      success: true,
      data: result,
    };
  }
}
