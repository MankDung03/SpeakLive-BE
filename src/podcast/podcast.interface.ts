export interface WordChunk {
  text: string;
  start: number;
  end: number;
}

export interface ParsedSentence {
  order: number;
  text: string;
  translation?: string;
  start: number;
  end: number;
  words: WordChunk[];
}

export interface WhisperChunk {
  text: string;
  timestamp: [number, number];
}

export interface WhisperTranscriptData {
  text?: string;
  chunks: WhisperChunk[];
}
