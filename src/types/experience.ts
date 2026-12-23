export type { ChapterId as SceneId } from '../world/story';
import type { ChapterId } from '../world/story';
import type { InteractionPrompt } from '../world/Interactions';

export type QualityLevel = 'high' | 'medium' | 'low';

export interface TicketRecord {
  id: string;
  ageLabel: string;
  birthDate: string; // YYYY-MM-DD
  pdfPath: string;
  downloadFilename: string;
}

export interface TicketLookupResult {
  found: boolean;
  ticket?: TicketRecord;
  message?: string;
}

export interface ITicketProvider {
  verifyBirthDate(day: number, month: number, year: number): Promise<TicketLookupResult>;
  findByIds(ids: string[]): TicketRecord[];
  totalCount(): number;
}

export interface ExperienceUIState {
  loadingProgress: number;
  isReady: boolean;
  webglError: boolean;
  activeScene: ChapterId;
  elapsed: number;
  isMuted: boolean;
  prompt: InteractionPrompt | null;
  isStarted: boolean;
  friends: number;
  showInvitation: boolean;
  caption: string | null;
  chapterTitle: string | null;
}
