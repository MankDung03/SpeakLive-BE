import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, OneToMany } from 'typeorm';
import type { WordEntity } from './word.entity.js';

@Entity('vocabulary_sets')
export class VocabularySetEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ nullable: true })
  description: string;

  @Column({ default: 0 })
  totalWords: number;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany('WordEntity', (word: any) => word.vocabularySet, { cascade: true })
  words: WordEntity[];
}
