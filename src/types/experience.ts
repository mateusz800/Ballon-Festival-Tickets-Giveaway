import * as THREE from 'three';

export type SceneId =
  | 'birth'
  | 'jungle'
  | 'underwater'
  | 'fantasy'
  | 'finale'
  | 'invitation';

export type QualityLevel = 'high' | 'medium' | 'low';

export interface MicroInteraction {
  readonly id: string;
  readonly sceneId: SceneId;
  readonly triggerTime: number;
  readonly autoFallbackDelay: number;
  readonly holdAtTime?: number;
  readonly hintText?: string;
  readonly isHoldInteraction?: boolean;

  isActiveAt(time: number): boolean;
  getInteractiveObjects(): THREE.Object3D[];
  onTrigger(hitPoint?: THREE.Vector3, pointerVelocity?: THREE.Vector2): void;
  onHoldProgress?(delta: number): void;
  update(time: number, delta: number): void;
  isCompleted(): boolean;
  reset(): void;
}

export interface TicketRecord {
  id: string;
  ageLabel: string;
  birthDate: string; // YYYY-MM-DD
  pdfPath: string;
  downloadFilename: string;
}

export interface TicketLookupResult {
  found: boolean;
  pdfPath?: string;
  downloadFilename?: string;
  message?: string;
}

export interface ITicketProvider {
  verifyBirthDate(day: number, month: number, year: number): Promise<TicketLookupResult>;
}

export interface ExperienceUIState {
  loadingProgress: number;
  isReady: boolean;
  webglError: boolean;
  activeScene: SceneId;
  elapsed: number;
  isMuted: boolean;
  interactionHint: string | null;
  showInvitation: boolean;
  showInvitationDetails: boolean;
}
