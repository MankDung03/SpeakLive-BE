import { Injectable, BadRequestException, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import * as XLSX from 'xlsx';
import { VocabularySetEntity } from './vocabulary-set.entity.js';
import { WordEntity } from './word.entity.js';

export interface UploadedFileItem {
  fieldname?: string;
  originalname: string;
  encoding?: string;
  mimetype?: string;
  size?: number;
  buffer: Buffer;
}

// Từ điển ánh xạ loại từ mặc định cho các từ phổ biến đã có trong DB
const COMMON_WORD_TYPES: Record<string, string> = {
  resilient: 'adj',
  journey: 'n',
  apple: 'n',
  curious: 'adj',
  deadline: 'n',
  hello: 'int, n',
  vocabulary: 'n',
  practice: 'v, n',
  study: 'v, n',
  learn: 'v',
  speak: 'v',
  live: 'v, adj',
  listen: 'v',
  read: 'v',
  write: 'v',
  book: 'n, v',
  water: 'n, v',
  happy: 'adj',
  beautiful: 'adj',
  quickly: 'adv',
  fast: 'adj, adv',
  slowly: 'adv',
};

@Injectable()
export class VocabularyService implements OnModuleInit {
  constructor(
    @InjectRepository(VocabularySetEntity)
    private setRepository: Repository<VocabularySetEntity>,
    @InjectRepository(WordEntity)
    private wordRepository: Repository<WordEntity>,
  ) {}

  async onModuleInit() {
    try {
      // Tìm các từ vựng hiện có trong DB chưa có loại từ (type IS NULL hoặc rỗng)
      const wordsWithoutType = await this.wordRepository.find({
        where: [{ type: IsNull() }, { type: '' }],
      });

      if (wordsWithoutType.length > 0) {
        let updatedCount = 0;
        for (const w of wordsWithoutType) {
          const lowerWord = w.word.trim().toLowerCase();
          if (COMMON_WORD_TYPES[lowerWord]) {
            w.type = COMMON_WORD_TYPES[lowerWord];
          } else {
            // Nếu không có trong từ điển mẫu, gán loại từ mặc định n dựa trên ngữ cảnh
            w.type = 'n';
          }
          await this.wordRepository.save(w);
          updatedCount++;
        }
        console.log(`[VocabularyService] Đã cập nhật loại từ (type) cho ${updatedCount} từ vựng hiện có trong DB local.`);
      }
    } catch (err) {
      console.error('[VocabularyService] Lỗi khi cập nhật loại từ tự động:', err);
    }
  }

  async getAllSets(): Promise<VocabularySetEntity[]> {
    return this.setRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async getSetById(id: string): Promise<VocabularySetEntity> {
    const set = await this.setRepository.findOne({
      where: { id },
      relations: { words: true },
    });

    if (!set) {
      throw new NotFoundException(`Không tìm thấy bộ từ vựng với ID: ${id}`);
    }
    return set;
  }

  async parseAndSaveFile(file: UploadedFileItem, title?: string, description?: string): Promise<VocabularySetEntity> {
    if (!file || !file.buffer) {
      throw new BadRequestException('Vui lòng cung cấp file Excel/CSV hợp lệ.');
    }

    try {
      const workbook = XLSX.read(file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];

      const rows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '' });

      if (!rows || rows.length === 0) {
        throw new BadRequestException('File không chứa dữ liệu hoặc sai định dạng.');
      }

      let headerRowIndex = -1;
      let colIndices = { word: 0, meaning: 1, pronunciation: 2, example: 3, type: -1 };

      for (let i = 0; i < Math.min(rows.length, 10); i++) {
        if (!rows[i] || !Array.isArray(rows[i])) continue;
        const rowValues = rows[i].map((v: any) => String(v).trim().toLowerCase());
        const hasWordHeader = rowValues.some((v: string) => ['word', 'từ', 'tu', 'english'].includes(v));
        const hasMeaningHeader = rowValues.some((v: string) => ['meaning', 'nghĩa', 'nghia', 'vietnamese'].includes(v));

        if (hasWordHeader || hasMeaningHeader) {
          headerRowIndex = i;
          rowValues.forEach((val: string, colIdx: number) => {
            if (['word', 'từ', 'tu', 'english'].includes(val)) colIndices.word = colIdx;
            if (['meaning', 'nghĩa', 'nghia', 'vietnamese'].includes(val)) colIndices.meaning = colIdx;
            if (['pronunciation', 'phiên âm', 'phien am', 'ipa'].includes(val)) colIndices.pronunciation = colIdx;
            if (['example', 'ví dụ', 'vi du'].includes(val)) colIndices.example = colIdx;
            if (['type', 'loại từ', 'loai tu', 'pos', 'part of speech'].includes(val)) colIndices.type = colIdx;
          });
          break;
        }
      }

      const startRow = headerRowIndex !== -1 ? headerRowIndex + 1 : 0;
      const wordEntities: WordEntity[] = [];

      for (let i = startRow; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length === 0) continue;

        const wordVal = String(row[colIndices.word] || '').trim();
        const meaningVal = String(row[colIndices.meaning] || '').trim();
        const pronunVal = String(row[colIndices.pronunciation] || '').trim();
        const exampleVal = String(row[colIndices.example] || '').trim();
        const typeVal = colIndices.type !== -1 ? String(row[colIndices.type] || '').trim() : '';

        if (!wordVal || !meaningVal) continue;

        if (['word', 'từ', 'tu'].includes(wordVal.toLowerCase()) && ['meaning', 'nghĩa', 'nghia'].includes(meaningVal.toLowerCase())) {
          continue;
        }

        const wordEntity = this.wordRepository.create({
          word: wordVal,
          meaning: meaningVal,
          pronunciation: pronunVal,
          example: exampleVal,
          type: typeVal || undefined,
        });
        wordEntities.push(wordEntity);
      }

      if (wordEntities.length === 0) {
        throw new BadRequestException('Không tìm thấy từ vựng hợp lệ trong file. Vui lòng kiểm tra định dạng cột.');
      }

      const setEntity = this.setRepository.create({
        title: title || file.originalname.replace(/\.[^/.]+$/, '') || 'Bộ từ vựng mới',
        description: description || `Được tải lên từ file ${file.originalname}`,
        totalWords: wordEntities.length,
        words: wordEntities,
      });

      return await this.setRepository.save(setEntity);
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(`Lỗi khi đọc file Excel/CSV: ${err.message}`);
    }
  }

  async deleteSet(id: string): Promise<boolean> {
    const set = await this.setRepository.findOne({ where: { id } });
    if (!set) {
      throw new NotFoundException(`Không tìm thấy bộ từ vựng với ID: ${id}`);
    }
    await this.setRepository.remove(set);
    return true;
  }
}
