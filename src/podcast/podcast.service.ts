import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PodcastLessonEntity } from './podcast-lesson.entity.js';
import { PodcastSentenceEntity } from './podcast-sentence.entity.js';
import { ParsedSentence, WhisperChunk, WhisperTranscriptData } from './podcast.interface.js';
import { GoogleGenAI } from '@google/genai';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

@Injectable()
export class PodcastService {
  constructor(
    @InjectRepository(PodcastLessonEntity)
    private readonly lessonRepo: Repository<PodcastLessonEntity>,
    @InjectRepository(PodcastSentenceEntity)
    private readonly sentenceRepo: Repository<PodcastSentenceEntity>,
  ) {}

  /**
   * Lấy danh sách tất cả các bài podcast
   */
  async getAllLessons(): Promise<PodcastLessonEntity[]> {
    return this.lessonRepo.find({
      order: { createdAt: 'DESC' },
      relations: { sentences: true },
    });
  }

  /**
   * Lấy chi tiết bài podcast kèm theo danh sách câu thoại có timeline
   */
  async getLessonById(id: string): Promise<PodcastLessonEntity> {
    const lesson = await this.lessonRepo.findOne({
      where: { id },
      relations: { sentences: true },
    });

    if (!lesson) {
      throw new NotFoundException(`Không tìm thấy bài podcast với ID: ${id}`);
    }

    // Sắp xếp các câu theo thứ tự
    lesson.sentences.sort((a, b) => a.order - b.order);
    return lesson;
  }

  /**
   * Xoá bài học và các file audio/ảnh liên quan
   */
  async deleteLesson(id: string): Promise<{ success: boolean; message: string }> {
    const lesson = await this.lessonRepo.findOne({ where: { id } });
    if (!lesson) {
      throw new NotFoundException(`Không tìm thấy bài podcast với ID: ${id}`);
    }

    // Xoá file audio nếu có
    if (lesson.audioUrl && lesson.audioUrl.startsWith('/uploads/')) {
      const audioPath = path.join(process.cwd(), lesson.audioUrl);
      if (fs.existsSync(audioPath)) {
        try {
          fs.unlinkSync(audioPath);
        } catch (e) {
          console.warn('Lỗi khi xoá file audio:', e);
        }
      }
    }

    // Xoá file thumbnail nếu có
    if (lesson.thumbnailUrl && lesson.thumbnailUrl.startsWith('/uploads/')) {
      const thumbPath = path.join(process.cwd(), lesson.thumbnailUrl);
      if (fs.existsSync(thumbPath)) {
        try {
          fs.unlinkSync(thumbPath);
        } catch (e) {
          console.warn('Lỗi khi xoá thumbnail:', e);
        }
      }
    }

    await this.lessonRepo.remove(lesson);
    return { success: true, message: 'Đã xoá bài học thành công!' };
  }

  /**
   * Gom các chunks từ Whisper thành từng câu hoàn chỉnh
   */
  parseWhisperChunks(chunks: WhisperChunk[]): ParsedSentence[] {
    const sentences: ParsedSentence[] = [];
    let currentWords: { text: string; start: number; end: number }[] = [];
    let sentIndex = 0;

    for (const chunk of chunks) {
      const trimmed = chunk.text ? chunk.text.trim() : '';
      if (!trimmed) continue;

      const start = chunk.timestamp ? chunk.timestamp[0] ?? 0 : 0;
      const end = chunk.timestamp ? chunk.timestamp[1] ?? start : start;

      currentWords.push({ text: trimmed, start, end });

      if (/[.?!]$/.test(trimmed)) {
        const text = currentWords.map((w) => w.text).join(' ');
        const sStart = currentWords[0].start;
        const sEnd = currentWords[currentWords.length - 1].end;

        sentences.push({
          order: sentIndex + 1,
          text,
          translation: '',
          start: sStart,
          end: sEnd,
          words: [...currentWords],
        });

        currentWords = [];
        sentIndex++;
      }
    }

    if (currentWords.length > 0) {
      const text = currentWords.map((w) => w.text).join(' ');
      const sStart = currentWords[0].start;
      const sEnd = currentWords[currentWords.length - 1].end;

      sentences.push({
        order: sentIndex + 1,
        text,
        translation: '',
        start: sStart,
        end: sEnd,
        words: [...currentWords],
      });
    }

    return sentences;
  }

  /**
   * Dịch các câu tiếng Anh sang tiếng Việt bằng Gemini AI
   */
  async translateSentencesWithAi(sentences: ParsedSentence[]): Promise<ParsedSentence[]> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('Chưa có GEMINI_API_KEY, bỏ qua bước dịch tự động');
      return sentences;
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const sentenceListText = sentences.map((s, idx) => `${idx + 1}. ${s.text}`).join('\n');

      const prompt = `Dịch danh sách các câu tiếng Anh sau sang tiếng Việt chuẩn, tự nhiên, phù hợp bối cảnh học tiếng Anh giao tiếp.
Trả về định dạng JSON array với các chuỗi tiếng Việt theo đúng thứ tự:
["Bản dịch câu 1", "Bản dịch câu 2", ...]
Chỉ trả về JSON hợp lệ, không thêm bất kỳ văn bản giải thích nào khác.

Danh sách câu:
${sentenceListText}`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      });

      const responseText = response.text ? response.text.trim() : '';
      // Parse JSON array từ câu trả lời của AI
      const jsonMatch = responseText.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const translations: string[] = JSON.parse(jsonMatch[0]);
        for (let i = 0; i < sentences.length; i++) {
          if (translations[i]) {
            sentences[i].translation = translations[i];
          }
        }
      }
    } catch (err) {
      console.error('Lỗi khi gọi AI dịch Vietsub:', err);
    }

    return sentences;
  }

  /**
   * Xử lý tải lên bài học mới từ Admin
   */
  async createLessonFromUpload(
    audioFile: any,
    transcriptFile: any,
    thumbnailFile: any,
    metadata: {
      title?: string;
      vietnameseTitle?: string;
      level?: string;
      category?: string;
      description?: string;
      autoTranslate?: string | boolean;
    },
  ): Promise<PodcastLessonEntity> {
    if (!audioFile) {
      throw new BadRequestException('Vui lòng chọn file âm thanh (.mp3, .wav, .m4a)');
    }
    if (!transcriptFile) {
      throw new BadRequestException('Vui lòng chọn file transcript (.json từ Whisper)');
    }

    // 1. Lưu file Audio
    const uploadsAudioDir = path.join(process.cwd(), 'uploads', 'audio');
    if (!fs.existsSync(uploadsAudioDir)) {
      fs.mkdirSync(uploadsAudioDir, { recursive: true });
    }
    const audioExt = path.extname(audioFile.originalname) || '.mp3';
    const audioFileName = `${randomUUID()}${audioExt}`;
    const audioFilePath = path.join(uploadsAudioDir, audioFileName);
    fs.writeFileSync(audioFilePath, audioFile.buffer);
    const audioUrl = `/uploads/audio/${audioFileName}`;

    // 2. Lưu Thumbnail (nếu có)
    let thumbnailUrl = '';
    if (thumbnailFile) {
      const uploadsImgDir = path.join(process.cwd(), 'uploads', 'images');
      if (!fs.existsSync(uploadsImgDir)) {
        fs.mkdirSync(uploadsImgDir, { recursive: true });
      }
      const imgExt = path.extname(thumbnailFile.originalname) || '.jpg';
      const imgFileName = `${randomUUID()}${imgExt}`;
      const imgFilePath = path.join(uploadsImgDir, imgFileName);
      fs.writeFileSync(imgFilePath, thumbnailFile.buffer);
      thumbnailUrl = `/uploads/images/${imgFileName}`;
    }

    // 3. Đọc và parse Transcript JSON
    let parsedSentences: ParsedSentence[] = [];
    let duration = 0;
    try {
      const jsonContent = JSON.parse(transcriptFile.buffer.toString('utf8')) as WhisperTranscriptData;
      if (!jsonContent.chunks || !Array.isArray(jsonContent.chunks)) {
        throw new BadRequestException('File JSON không chứa mảng chunks hợp lệ của Whisper!');
      }

      parsedSentences = this.parseWhisperChunks(jsonContent.chunks);

      const lastChunk = jsonContent.chunks[jsonContent.chunks.length - 1];
      duration = lastChunk?.timestamp?.[1] || 60;
    } catch (err: any) {
      throw new BadRequestException(`Lỗi đọc file transcript JSON: ${err.message}`);
    }

    // 4. Tự động dịch Vietsub nếu bật tuỳ chọn
    const shouldTranslate = metadata.autoTranslate === 'true' || metadata.autoTranslate === true;
    if (shouldTranslate) {
      parsedSentences = await this.translateSentencesWithAi(parsedSentences);
    }

    // 5. Lưu vào Database PostgreSQL
    const lesson = this.lessonRepo.create({
      title: metadata.title || path.basename(audioFile.originalname, audioExt),
      vietnameseTitle: metadata.vietnameseTitle || '',
      thumbnailUrl: thumbnailUrl || '/images/default-podcast.jpg',
      audioUrl,
      duration,
      level: metadata.level || 'A2 - B1',
      category: metadata.category || 'Giao tiếp hàng ngày',
      description: metadata.description || 'Luyện nghe câu chuyện tự sự tương tác.',
    });

    const savedLesson = await this.lessonRepo.save(lesson);

    // Lưu các câu thoại
    const sentenceEntities = parsedSentences.map((s) =>
      this.sentenceRepo.create({
        order: s.order,
        text: s.text,
        translation: s.translation || '',
        start: s.start,
        end: s.end,
        words: s.words,
        lesson: savedLesson,
      }),
    );

    savedLesson.sentences = await this.sentenceRepo.save(sentenceEntities);
    return savedLesson;
  }
}
