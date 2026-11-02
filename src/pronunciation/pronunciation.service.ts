import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import {
  AssessPronunciationDto,
  PronunciationAssessmentResult,
} from './dto/assess-pronunciation.dto.js';

@Injectable()
export class PronunciationService {
  async assessPronunciation(
    dto: AssessPronunciationDto,
  ): Promise<PronunciationAssessmentResult> {
    const { targetText, recognizedText, phonetic, meaning } = dto;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new InternalServerErrorException(
        'Chưa cấu hình GEMINI_API_KEY trong file .env của backend',
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const systemInstruction = `You are a certified, world-class English Phonetics and Pronunciation Coach for Vietnamese learners.
Your mission is to evaluate a learner's pronunciation based on the Target Word/Phrase, its IPA phonetic transcription, and the Speech-to-Text Recognized Word/Phrase.

EVALUATION CRITERIA:
1. Overall Score (0 - 100): Weighted score of accuracy, fluency, and completeness.
2. If recognizedText closely matches targetText (ignoring case/punctuation), overall score should be 85-100.
3. If recognizedText has minor errors (e.g. missed ending sounds /s/, /t/, /d/, /ed/, wrong vowel), overall score is 60-84.
4. If recognizedText is substantially different or empty, overall score is 10-50.
5. Provide specific, practical mouth and tongue placement instructions in Vietnamese (tiếng Việt), focusing on common mistakes for Vietnamese speakers (e.g. dropping ending sounds /s/, /t/, /d/, confusing /l/ & /n/, /θ/ & /s/, /ʃ/ & /s/).

OUTPUT MUST BE VALID JSON MATCHING THIS EXACT SCHEMA:
{
  "overallScore": number (0-100),
  "accuracyScore": number (0-100),
  "fluencyScore": number (0-100),
  "completenessScore": number (0-100),
  "words": [
    {
      "word": string,
      "status": "correct" | "almost" | "incorrect",
      "phonetic": string,
      "feedback": string (in Vietnamese)
    }
  ],
  "generalFeedback": string (encouraging summary in Vietnamese),
  "tips": string[] (1-3 concrete tips in Vietnamese on mouth/tongue shape)
}`;

    const prompt = `Target Word/Phrase: "${targetText}"
IPA Phonetic: "${phonetic || 'N/A'}"
Meaning: "${meaning || 'N/A'}"
Recognized Speech: "${recognizedText || '(No speech detected)'}"

Evaluate the pronunciation and return ONLY the specified JSON format.`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        config: {
          systemInstruction,
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      });

      const responseText = response.text?.trim() || '{}';
      const parsed = JSON.parse(responseText);

      return {
        overallScore: Math.min(100, Math.max(0, Number(parsed.overallScore) || 75)),
        accuracyScore: Math.min(100, Math.max(0, Number(parsed.accuracyScore) || 75)),
        fluencyScore: Math.min(100, Math.max(0, Number(parsed.fluencyScore) || 80)),
        completenessScore: Math.min(
          100,
          Math.max(0, Number(parsed.completenessScore) || 80),
        ),
        targetText,
        recognizedText,
        phonetic,
        words: Array.isArray(parsed.words) ? parsed.words : [],
        generalFeedback:
          parsed.generalFeedback || 'Phát âm khá tốt, hãy tiếp tục luyện tập!',
        tips: Array.isArray(parsed.tips) ? parsed.tips : [],
      };
    } catch (error) {
      console.error('Error assessing pronunciation with Gemini:', error);
      return this.fallbackAssessment(targetText, recognizedText, phonetic);
    }
  }

  private fallbackAssessment(
    targetText: string,
    recognizedText: string,
    phonetic?: string,
  ): PronunciationAssessmentResult {
    const isExact =
      targetText.trim().toLowerCase() === recognizedText.trim().toLowerCase();
    const score = isExact ? 95 : recognizedText ? 65 : 30;

    return {
      overallScore: score,
      accuracyScore: score,
      fluencyScore: score,
      completenessScore: recognizedText ? 85 : 20,
      targetText,
      recognizedText,
      phonetic,
      words: [
        {
          word: targetText,
          status: isExact ? 'correct' : 'almost',
          phonetic: phonetic || '',
          feedback: isExact
            ? 'Phát âm chuẩn xác!'
            : 'Cần chú ý phát âm rõ hơn các âm tiết.',
        },
      ],
      generalFeedback: isExact
        ? 'Tuyệt vời! Bạn phát âm rất chuẩn xác.'
        : 'Cố gắng nghe lại giọng mẫu và phát âm tròn vành rõ chữ hơn nhé.',
      tips: [
        'Mở rộng khẩu hình miệng khi phát âm các nguyên âm dài.',
        'Lưu ý không bỏ quên các âm cuối (ending sounds).',
      ],
    };
  }
}
