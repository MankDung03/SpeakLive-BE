import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, OneToMany } from 'typeorm';
import type { PodcastSentenceEntity } from './podcast-sentence.entity.js';

@Entity('podcast_lessons')
export class PodcastLessonEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ nullable: true })
  vietnameseTitle: string;

  @Column({ nullable: true })
  thumbnailUrl: string;

  @Column()
  audioUrl: string;

  @Column({ type: 'float', default: 0 })
  duration: number;

  @Column({ default: 'A2 - B1' })
  level: string;

  @Column({ default: 'Giao tiếp hàng ngày' })
  category: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany('PodcastSentenceEntity', (sentence: any) => sentence.lesson, { cascade: true })
  sentences: PodcastSentenceEntity[];
}
