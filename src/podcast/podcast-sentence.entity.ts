import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import type { PodcastLessonEntity } from './podcast-lesson.entity.js';

@Entity('podcast_sentences')
export class PodcastSentenceEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int' })
  order: number;

  @Column({ type: 'text' })
  text: string;

  @Column({ type: 'text', nullable: true })
  translation: string;

  @Column({ type: 'float' })
  start: number;

  @Column({ type: 'float' })
  end: number;

  @Column({ type: 'jsonb' })
  words: { text: string; start: number; end: number }[];

  @ManyToOne('PodcastLessonEntity', (lesson: any) => lesson.sentences, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lesson_id' })
  lesson: PodcastLessonEntity;
}
