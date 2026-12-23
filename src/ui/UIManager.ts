import { ExperienceUIState } from '../types/experience';
import { ChapterId } from '../world/story';

/**
 * UIManager utrzymuje zsynchronizowany stan HUD, karty zaproszenia oraz komunikatów
 * pomiędzy silnikiem Three.js a warstwą React.
 */
export class UIManager {
  private state: ExperienceUIState = {
    loadingProgress: 0,
    isReady: false,
    webglError: false,
    activeScene: 'prologue',
    elapsed: 0,
    isMuted: false,
    interactionHint: null,
    showInvitation: false,
    showInvitationDetails: false,
    caption: null,
    chapterTitle: null,
  };
  private titleTimer: number | null = null;

  private detailTimer: number | null = null;
  private revealTimer: number | null = null;
  private listeners = new Set<(state: ExperienceUIState) => void>();

  public subscribe(listener: (state: ExperienceUIState) => void): () => void {
    this.listeners.add(listener);
    listener({ ...this.state });
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snapshot = { ...this.state };
    this.listeners.forEach((l) => l(snapshot));
  }

  public setLoadingProgress(pct: number): void {
    if (this.state.loadingProgress === pct) return;
    this.state.loadingProgress = pct;
    this.emit();
  }

  public markReady(): void {
    this.state.loadingProgress = 100;
    this.state.isReady = true;
    this.emit();
  }

  public showWebGLError(): void {
    this.state.webglError = true;
    this.state.isReady = true;
    this.emit();
  }

  public setMuted(muted: boolean): void {
    this.state.isMuted = muted;
    this.emit();
  }

  public setInteractionHint(hint: string | null): void {
    if (this.state.interactionHint === hint) return;
    this.state.interactionHint = hint;
    this.emit();
  }

  public setCaption(caption: string | null): void {
    if (this.state.caption === caption) return;
    this.state.caption = caption;
    this.emit();
  }

  public setChapter(id: ChapterId, title: string | null): void {
    this.state.activeScene = id;
    this.state.chapterTitle = title;
    this.emit();
    if (this.titleTimer !== null) window.clearTimeout(this.titleTimer);
    if (title) {
      this.titleTimer = window.setTimeout(() => {
        this.titleTimer = null;
        this.state.chapterTitle = null;
        this.emit();
      }, 3600);
    }
  }

  /** Wywoływane wyłącznie po kliknięciu i otwarciu skrzyni z biletem! */
  public revealInvitationAfterChest(): void {
    if (this.state.showInvitation || this.revealTimer !== null) return;
    this.revealTimer = window.setTimeout(() => {
      this.revealTimer = null;
      this.state.showInvitation = true;
      this.state.showInvitationDetails = false;
      this.emit();
      if (this.detailTimer !== null) window.clearTimeout(this.detailTimer);
      this.detailTimer = window.setTimeout(() => {
        this.state.showInvitationDetails = true;
        this.emit();
      }, 950);
    }, 1500);
  }

  public hideInvitation(): void {
    if (this.detailTimer !== null) {
      window.clearTimeout(this.detailTimer);
      this.detailTimer = null;
    }
    if (this.revealTimer !== null) {
      window.clearTimeout(this.revealTimer);
      this.revealTimer = null;
    }
    this.state.showInvitation = false;
    this.state.showInvitationDetails = false;
    this.state.elapsed = 0;
    this.state.activeScene = 'prologue';
    this.emit();
  }

  public dispose(): void {
    if (this.titleTimer !== null) {
      window.clearTimeout(this.titleTimer);
      this.titleTimer = null;
    }
    if (this.detailTimer !== null) {
      window.clearTimeout(this.detailTimer);
      this.detailTimer = null;
    }
    if (this.revealTimer !== null) {
      window.clearTimeout(this.revealTimer);
      this.revealTimer = null;
    }
    this.listeners.clear();
  }
}
