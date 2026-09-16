import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import type { VocabularySetEntity } from './vocabulary-set.entity.js';

@Entity('words')
export class WordEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  word: string;

  @Column()
  meaning: string;

  @Column({ nullable: true })
  pronunciation: string;

  @Column({ type: 'text', nullable: true })
  example: string;

  @Column({ nullable: true })
  type: string;

  @ManyToOne('VocabularySetEntity', (set: any) => set.words, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'set_id' })
  vocabularySet: VocabularySetEntity;
}
