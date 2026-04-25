import { API_BASE_URL } from './config';
import type { SearchCriteria } from '../types';

const API_BASE = API_BASE_URL;  // Use centralized config

export interface TopicDto {
  topicID: number;
  description: string;
  notes: string | null;
  createdDate: string;
  modifiedDate: string;
  isActive: boolean;
}

export interface TopicWithRelationsDto extends TopicDto {
  parentTopicIDs: number[];  // Parents of this topic
  childTopicIDs: number[];    // Children of this topic
  noteCount: number;
}

export interface NoteTopicDto {
  topicID: number;
  description: string;
}

export interface NoteLabelDto {
  labelID: number;
  labelName: string;
  colorCode: string | null;
}

export interface NoteDetailsDto {
  notesID: number;
  notes: string;
  createdDate: string;
  modifiedDate: string;
  createdByUserID: number | null;
  createdByUsername: string | null;
  createdByFullName: string | null;
  attachmentCount: number;
  topics: NoteTopicDto[];
  labels: NoteLabelDto[];
}

export interface CreateNoteDto {
  notes: string;
  topicIDs: number[];
  labelIDs: number[];
}

export interface UpdateNoteDto {
  notes: string;
  topicIDs: number[];
  labelIDs: number[];
  modifiedByUserUserID: number;
}

export interface CreateTopicDto {
  description: string;
  notes: string | null;
  parentTopicIDs?: number[];
}

