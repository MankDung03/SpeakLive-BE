import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';

export interface ChatMessageDto {
  sender: string;
  text: string;
}

export interface PostChatDto {
  message?: string;
  history?: ChatMessageDto[];
  topic?: string;
}

@Injectable()
export class ChatService {
  async processChat(dto: PostChatDto) {
    const { message, history, topic } = dto;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new InternalServerErrorException(
        'Chưa cấu hình GEMINI_API_KEY trong file .env của backend',
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    // Cấu hình prompt vai trò cho AI Tutor
    const systemInstruction = `You are a friendly, encouraging, and natural AI English Speaking Tutor named Lumina. 
Your goal is to converse naturally with the student in English.
CURRENT TOPIC: "${topic || 'General English Conversation'}"

Rules for response:
1. Keep your responses short, concise (1-3 sentences), simple, and conversational, perfect for a voice chat.
2. ALWAYS stay on topic and advance the conversation forward with natural follow-up questions.
3. NEVER repeat questions or greetings that have already been asked in the chat history.
4. If the user makes a minor grammar mistake, gently mention the correction briefly before answering.`;

    // Chuyển lịch sử trò chuyện sang định dạng Gemini
    const contents: any[] = (history || [])
      .slice(-10) // Lấy 10 tin nhắn gần nhất để giữ context
      .map((msg) => ({
        role: msg.sender === 'user' ? 'user' : 'model',
        parts: [{ text: msg.text }],
      }));

    // Thêm tin nhắn mới nhất của user (nếu có)
    if (message) {
      contents.push({
        role: 'user',
        parts: [{ text: message }],
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      config: {
        systemInstruction,
        temperature: 0.7,
        responseModalities: ['TEXT'],
      },
      contents,
    });

    const reply =
      response.text || "That's very interesting! Tell me more about that.";

    return { reply };
  }
}
