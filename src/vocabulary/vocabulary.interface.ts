export interface WordItem {
  id: string;
  word: string;
  meaning: string;
  pronunciation?: string;
  example?: string;
}

export interface VocabularySet {
  id: string;
  title: string;
  description?: string;
  totalWords: number;
  createdAt: string;
  words: WordItem[];
}
