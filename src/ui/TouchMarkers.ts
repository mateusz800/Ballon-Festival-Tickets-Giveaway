import { TouchMarker } from '../world/Interactions';

const HAND_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="#fff8de" d="M8 13V4.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V12m0-1.5a1.5 1.5 0 0 1 3 0V12m0-.5a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-2c-2.1 0-3.4-.6-4.7-2.3L3.9 15.2a1.5 1.5 0 0 1 2.4-1.8L8 15"/></svg>`;

export class TouchMarkers {
  private elements = new Map<string, HTMLDivElement>();

  constructor(private readonly layer: HTMLElement) {}

  private create(marker: TouchMarker): HTMLDivElement {
    const element = document.createElement('div');
    element.className = `touch-marker touch-marker--${marker.required ? 'required' : 'optional'} touch-marker--${marker.gesture}`;
    element.innerHTML = marker.required
      ? `<span class="touch-marker__ring"></span><span class="touch-marker__ring touch-marker__ring--late"></span><span class="touch-marker__hand">${HAND_ICON}</span>`
      : '<span class="touch-marker__ring"></span><span class="touch-marker__dot"></span>';
    this.layer.appendChild(element);
    return element;
  }

  public update(markers: TouchMarker[]): void {
    const shown = new Set(markers.map((marker) => marker.id));
    this.elements.forEach((element, id) => {
      if (shown.has(id)) return;
      element.remove();
      this.elements.delete(id);
    });
    const width = this.layer.clientWidth;
    const height = this.layer.clientHeight;
    markers.forEach((marker) => {
      let element = this.elements.get(marker.id);
      if (element && element.classList.contains('touch-marker--required') !== marker.required) {
        element.remove();
        element = undefined;
      }
      if (!element) {
        element = this.create(marker);
        this.elements.set(marker.id, element);
      }
      element.style.transform = `translate3d(${marker.x * width}px, ${marker.y * height}px, 0)`;
    });
  }

  public dispose(): void {
    this.elements.forEach((element) => element.remove());
    this.elements.clear();
  }
}
