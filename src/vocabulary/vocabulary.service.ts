import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import * as XLSX from 'xlsx';
import { VocabularySet, WordItem } from './vocabulary.interface.js';

export interface UploadedFileItem {
  fieldname?: string;
  originalname: string;
  encoding?: string;
  mimetype?: string;
  size?: number;
  buffer: Buffer;
}

@Injectable()
export class VocabularyService {
  // Lưu trữ in-memory cho bộ từ vựng (Có thể dễ dàng chuyển sang DB như MongoDB/PostgreSQL)
  private vocabularySets: Map<string, VocabularySet> = new Map();

  constructor() {
    // Thêm 1 bộ từ vựng mẫu mặc định
    const sampleId = 'sample-set-1';
    this.vocabularySets.set(sampleId, {
      id: sampleId,
      title: '300 Từ vựng Tiếng Anh Giao Tiếp Thông Dụng (Mẫu)',
      description: 'Bộ từ vựng cơ bản phục vụ giao tiếp hàng ngày',
      totalWords: 3,
      createdAt: new Date().toISOString(),
      words: [
        {
          id: 'w-1',
          word: 'Hello',
          meaning: 'Xin chào',
          pronunciation: '/həˈloʊ/',
          example: 'Hello, nice to meet you!'
        },
        {
          id: 'w-2',
          word: 'Vocabulary',
          meaning: 'Từ vựng',
          pronunciation: '/vəˈkæbjəleri/',
          example: 'Building your vocabulary takes time.'
        },
        {
          id: 'w-3',
          word: 'Practice',
          meaning: 'Luyện tập, thực hành',
          pronunciation: '/ˈpræktɪs/',
          example: 'Practice makes perfect.'
        }
      ]
    });
  }

  getAllSets(): VocabularySet[] {
    return Array.from(this.vocabularySets.values()).map(set => ({
      ...set,
      words: [] // Không trả về mảng words nặng khi lấy danh sách tất cả
    }));
  }

  getSetById(id: string): VocabularySet {
    const set = this.vocabularySets.get(id);
    if (!set) {
      throw new NotFoundException(`Không tìm thấy bộ từ vựng với ID: ${id}`);
    }
    return set;
  }

  parseAndSaveFile(file: UploadedFileItem, title?: string, description?: string): VocabularySet {
    if (!file || !file.buffer) {
      throw new BadRequestException('Vui lòng cung cấp file Excel/CSV hợp lệ.');
    }

    try {
      const workbook = XLSX.read(file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];

      // Lấy dữ liệu dưới dạng mảng các dòng (mảng 2 chiều với header=1)
      const rows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '' });

      if (!rows || rows.length === 0) {
        throw new BadRequestException('File không chứa dữ liệu hoặc sai định dạng.');
      }

      // Xác định dòng header (nếu có)
      let headerRowIndex = -1;
      let colIndices = { word: 0, meaning: 1, pronunciation: 2, example: 3 };

      for (let i = 0; i < Math.min(rows.length, 3); i++) {
        const rowValues = rows[i].map((v: any) => String(v).trim().toLowerCase());
        const hasWordHeader = rowValues.some((v: string) => ['word', 'từ', 'tu', 'english'].includes(v));
        const hasMeaningHeader = rowValues.some((v: string) => ['meaning', 'nghĩa', 'nghia', 'vietnamese'].includes(v));

        if (hasWordHeader || hasMeaningHeader) {
          headerRowIndex = i;
          // Tìm index từng cột
          rowValues.forEach((val: string, colIdx: number) => {
            if (['word', 'từ', 'tu', 'english'].includes(val)) colIndices.word = colIdx;
            if (['meaning', 'nghĩa', 'nghia', 'vietnamese'].includes(val)) colIndices.meaning = colIdx;
            if (['pronunciation', 'phiên âm', 'phien am', 'ipa'].includes(val)) colIndices.pronunciation = colIdx;
            if (['example', 'ví dụ', 'vi du'].includes(val)) colIndices.example = colIdx;
          });
          break;
        }
      }

      const startRow = headerRowIndex !== -1 ? headerRowIndex + 1 : 0;
      const words: WordItem[] = [];

      for (let i = startRow; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length === 0) continue;

        const wordVal = String(row[colIndices.word] || '').trim();
        const meaningVal = String(row[colIndices.meaning] || '').trim();
        const pronunVal = String(row[colIndices.pronunciation] || '').trim();
        const exampleVal = String(row[colIndices.example] || '').trim();

        // Bỏ qua nếu cột từ hoặc nghĩa trống
        if (!wordVal || !meaningVal) continue;

        // Bỏ qua nếu trùng tên header (trường hợp lặp)
        if (['word', 'từ', 'tu'].includes(wordVal.toLowerCase()) && ['meaning', 'nghĩa', 'nghia'].includes(meaningVal.toLowerCase())) {
          continue;
        }

        words.push({
          id: `w-${Date.now()}-${i}`,
          word: wordVal,
          meaning: meaningVal,
          pronunciation: pronunVal,
          example: exampleVal
        });
      }

      if (words.length === 0) {
        throw new BadRequestException('Không tìm thấy từ vựng hợp lệ trong file. Vui lòng kiểm tra định dạng cột.');
      }

      const setId = `set-${Date.now()}`;
      const newSet: VocabularySet = {
        id: setId,
        title: title || file.originalname.replace(/\.[^/.]+$/, '') || 'Bộ từ vựng mới',
        description: description || `Được tải lên từ file ${file.originalname}`,
        totalWords: words.length,
        createdAt: new Date().toISOString(),
        words
      };

      this.vocabularySets.set(setId, newSet);
      return newSet;
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(`Lỗi khi đọc file Excel/CSV: ${err.message}`);
    }
  }

  deleteSet(id: string): boolean {
    if (!this.vocabularySets.has(id)) {
      throw new NotFoundException(`Không tìm thấy bộ từ vựng với ID: ${id}`);
    }
    return this.vocabularySets.delete(id);
  }
}
