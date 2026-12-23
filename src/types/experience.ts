export type { ChapterId as SceneId } from '../world/story';
import type { ChapterId } from '../world/story';
import type { InteractionPrompt } from '../world/Interactions';

export type QualityLevel = 'high' | 'medium' | 'low';

export interface EncryptedPdf {
  file: string;
  downloadFilename: string;
}

export interface TicketIndex {
  tickets: TicketRecord[];
  allTickets: EncryptedPdf;
}

export interface TicketRecord extends EncryptedPdf {
  id: string;
  type: 'normalny' | 'ulgowy';
  birthDate: string; // YYYY-MM-DD
}

export interface TicketLookupResult {
  found: boolean;
  ticket?: TicketRecord;
  message?: string;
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
}
