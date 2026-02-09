export class HUD {
  private speedEl: HTMLElement;
  private turboFill: HTMLElement;
  private lapEl: HTMLElement;
  private buoyEl: HTMLElement;
  private buoyHint: HTMLElement;
  private countdownEl: HTMLElement;
  private menuEl: HTMLElement;
  private finishEl: HTMLElement;
  private finishTimeEl: HTMLElement;
  private feedbackEl: HTMLElement;
  private feedbackTimeout: number | null = null;

  constructor() {
    this.speedEl = document.getElementById('speed-display')!;
    this.turboFill = document.getElementById('turbo-fill')!;
    this.lapEl = document.getElementById('lap-display')!;
    this.buoyEl = document.getElementById('buoy-display')!;
    this.buoyHint = document.getElementById('buoy-hint')!;
    this.countdownEl = document.getElementById('countdown')!;
    this.menuEl = document.getElementById('menu-screen')!;
    this.finishEl = document.getElementById('finish-screen')!;
    this.finishTimeEl = document.getElementById('finish-time')!;
    this.feedbackEl = document.getElementById('pass-feedback')!;
  }

  updateSpeed(speed: number) {
    const kmh = Math.round(speed * 3.6);
    this.speedEl.innerHTML = `${kmh} <span id="speed-unit">km/h</span>`;
  }

  updateTurbo(value: number) {
    const pct = Math.round(value * 100);
    this.turboFill.style.width = `${pct}%`;
    if (value >= 0.95) {
      this.turboFill.classList.add('max');
    } else {
      this.turboFill.classList.remove('max');
    }
  }

  updateLap(current: number, total: number) {
    this.lapEl.textContent = `LAP ${current}/${total}`;
  }

  updateMissCount(count: number) {
    this.buoyEl.textContent = `Missed: ${count} / 5`;
    this.buoyEl.style.color = count >= 4 ? '#ef5350' : 'white';
  }

  updateBuoyHint(type: 'red' | 'yellow' | null) {
    if (!type) {
      this.buoyHint.style.display = 'none';
      return;
    }
    this.buoyHint.style.display = 'block';
    this.buoyHint.className = type;
    if (type === 'red') {
      this.buoyHint.innerHTML = '&#9654; Pass RIGHT of red buoy';
    } else {
      this.buoyHint.innerHTML = '&#9664; Pass LEFT of yellow buoy';
    }
  }

  showFeedback(text: string, color: string) {
    this.feedbackEl.textContent = text;
    this.feedbackEl.style.color = color;
    this.feedbackEl.style.display = 'block';
    if (this.feedbackTimeout) clearTimeout(this.feedbackTimeout);
    this.feedbackTimeout = window.setTimeout(() => {
      this.feedbackEl.style.display = 'none';
    }, 800);
  }

  showCountdown(text: string) {
    this.countdownEl.style.display = 'block';
    this.countdownEl.textContent = text;
    this.countdownEl.style.color = text === 'GO!' ? '#4caf50' : 'white';
  }

  hideCountdown() {
    this.countdownEl.style.display = 'none';
  }

  showMenu() {
    this.menuEl.style.display = 'flex';
  }

  hideMenu() {
    this.menuEl.style.display = 'none';
  }

  showFinish(timeMs: number) {
    const mins = Math.floor(timeMs / 60000);
    const secs = Math.floor((timeMs % 60000) / 1000);
    const ms = Math.floor(timeMs % 1000);
    this.finishTimeEl.textContent = `Time: ${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
    (this.finishEl.querySelector('h2') as HTMLElement).textContent = 'RACE COMPLETE!';
    this.finishEl.style.display = 'flex';
  }

  hideFinish() {
    this.finishEl.style.display = 'none';
  }

  showDisqualified() {
    this.finishTimeEl.textContent = 'DISQUALIFIED — Too many missed buoys!';
    (this.finishEl.querySelector('h2') as HTMLElement).textContent = 'RACE OVER';
    this.finishEl.style.display = 'flex';
  }

  hideRaceHUD() {
    this.speedEl.style.display = 'none';
    document.getElementById('turbo-container')!.style.display = 'none';
    this.lapEl.style.display = 'none';
    this.buoyEl.style.display = 'none';
    this.buoyHint.style.display = 'none';
  }

  showRaceHUD() {
    this.speedEl.style.display = 'block';
    document.getElementById('turbo-container')!.style.display = 'block';
    this.lapEl.style.display = 'block';
    this.buoyEl.style.display = 'block';
    this.buoyHint.style.display = 'block';
  }
}
