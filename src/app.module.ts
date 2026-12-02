import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ChatService } from './chat.service.js';
import { VocabularyModule } from './vocabulary/vocabulary.module.js';
import { VocabularySetEntity } from './vocabulary/vocabulary-set.entity.js';
import { WordEntity } from './vocabulary/word.entity.js';
import { PronunciationModule } from './pronunciation/pronunciation.module.js';
import { PodcastModule } from './podcast/podcast.module.js';
import { PodcastLessonEntity } from './podcast/podcast-lesson.entity.js';
import { PodcastSentenceEntity } from './podcast/podcast-sentence.entity.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('DB_HOST', 'localhost'),
        port: configService.get<number>('DB_PORT', 5432),
        username: configService.get<string>('DB_USERNAME', 'postgres'),
        password: configService.get<string>('DB_PASSWORD', 'postgrespassword'),
        database: configService.get<string>('DB_NAME', 'speaklive_db'),
        entities: [VocabularySetEntity, WordEntity, PodcastLessonEntity, PodcastSentenceEntity],
        autoLoadEntities: true,
        synchronize: true, // Tự động tạo bảng & sync schema trong DB
        ssl:
          configService.get<string>('DB_SSL') === 'true' ||
          configService.get<string>('DB_HOST', '').includes('supabase.com') ||
          configService.get<string>('NODE_ENV') === 'production'
            ? { rejectUnauthorized: false }
            : false,
      }),
    }),
    VocabularyModule,
    PronunciationModule,
    PodcastModule,
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com
    ...(process.env.OBSERVE_APP_KEY && process.env.OBSERVE_APP_SECRET
      ? [
          ObserveModule.forRoot({
            appKey: process.env.OBSERVE_APP_KEY,
            appSecret: process.env.OBSERVE_APP_SECRET,
            serviceId: process.env.OBSERVE_SERVICE_ID || 'backend',
          }),
        ]
      : []),
  ],
  controllers: [AppController],
  providers: [AppService, ChatService],
})
export class AppModule {}

