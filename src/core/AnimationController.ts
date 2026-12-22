import { EXPERIENCE_DURATION } from '../config/eventConfig';
import { QualityLevel, SceneId } from '../types/experience';

export class AnimationController {
  public elapsed = 0;
  public isPlaying = false;
  public quality: QualityLevel = 'high';

  private fpsSamples: number[] = [];
  private qualityCallbacks: Array<(q: QualityLevel) => void> = [];

  public start(): void {
    this.isPlaying = true;
  }

  public pause(): void {
    this.isPlaying = false;
  }

  public resume(): void {
    this.isPlaying = true;
  }

  public jumpTo(seconds: number): void {
    this.elapsed = Math.min(Math.max(0, seconds), EXPERIENCE_DURATION);
  }

  public reset(): void {
    this.elapsed = 0;
    this.isPlaying = true;
  }

  public onQualityChange(cb: (q: QualityLevel) => void): void {
    this.qualityCallbacks.push(cb);
  }

  public step(rawDelta: number): number {
    const delta = Math.min(rawDelta, 0.08);
    if (!this.isPlaying) return 0;

    this.monitorPerformance(delta);
    this.elapsed = Math.min(EXPERIENCE_DURATION, this.elapsed + delta);
    return delta;
  }

  public get normalized(): number {
    return this.elapsed / EXPERIENCE_DURATION;
  }

  public getActiveSceneId(): SceneId {
    const t = this.elapsed;
    if (t < 3.5) return 'birth';
    if (t < 13.6) return 'jungle';
    if (t < 24.0) return 'underwater';
    if (t < 35.3) return 'fantasy';
    if (t < 44.9) return 'finale';
    return 'invitation';
  }

  private monitorPerformance(delta: number): void {
    if (delta <= 0) return;
    const fps = 1 / delta;
    this.fpsSamples.push(fps);
    if (this.fpsSamples.length < 60) return;

    const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
    this.fpsSamples.length = 0;

    let next: QualityLevel = this.quality;
    if (avg < 26) next = 'low';
    else if (avg < 42 && this.quality === 'high') next = 'medium';

    if (next !== this.quality) {
      this.quality = next;
      this.qualityCallbacks.forEach((cb) => cb(next));
    }
  }
}
