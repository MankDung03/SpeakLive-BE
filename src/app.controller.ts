import { Controller, Get, Post, Body } from '@nestjs/common';
import { AppService } from './app.service.js';
import { ChatService } from './chat.service.js';
import type { PostChatDto } from './chat.service.js';


@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly chatService: ChatService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Post('api/chat')
  async postChat(@Body() body: PostChatDto) {
    return this.chatService.processChat(body);
  }
}

