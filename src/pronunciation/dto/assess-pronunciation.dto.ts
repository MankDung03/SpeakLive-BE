export class AssessPronunciationDto {
  targetText: string;
  recognizedText: string;
  phonetic?: string;
  meaning?: string;
}

export interface WordBreakdown {
  word: string;
  status: 'correct' | 'almost' | 'incorrect';
  phonetic?: string;
  feedback?: string;
}

export interface PronunciationAssessmentResult {
  overallScore: number;
  accuracyScore: number;
  fluencyScore: number;
  completenessScore: number;
  recognizedText: string;
  targetText: string;
  phonetic?: string;
  words: WordBreakdown[];
  generalFeedback: string;
  tips: string[];
}
