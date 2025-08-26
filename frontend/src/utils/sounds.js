// Sound utility for UI feedback using Web Audio API
class SoundManager {
  constructor() {
    this.audioContext = null;
    this.enabled = true;
    
    // Initialize on first user interaction
    this.initPromise = null;
  }

  async init() {
    if (this.audioContext) return;
    
    try {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    } catch (error) {
      console.warn('Web Audio API not supported');
      this.enabled = false;
    }
  }

  // Create oscillator-based sound effects
  createBeep(frequency = 800, duration = 0.1, type = 'sine') {
    if (!this.enabled || !this.audioContext) return;

    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(this.audioContext.destination);

    oscillator.frequency.value = frequency;
    oscillator.type = type;

    // Envelope for smooth sound
    const now = this.audioContext.currentTime;
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.1, now + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + duration);

    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  // Specific sound effects
  playHover() {
    this.createBeep(600, 0.05, 'sine');
  }

  playClick() {
    this.createBeep(800, 0.08, 'square');
  }

  playBlockSelect() {
    this.createBeep(1000, 0.12, 'triangle');
  }

  playCommit() {
    // Two-tone commit sound
    this.createBeep(800, 0.15, 'sine');
    setTimeout(() => this.createBeep(1200, 0.1, 'sine'), 100);
  }

  playReveal() {
    // Descending reveal sound
    this.createBeep(1200, 0.2, 'triangle');
    setTimeout(() => this.createBeep(900, 0.15, 'triangle'), 120);
  }

  playSuccess() {
    // Ascending success chord
    this.createBeep(800, 0.3, 'sine');
    setTimeout(() => this.createBeep(1000, 0.25, 'sine'), 50);
    setTimeout(() => this.createBeep(1200, 0.2, 'sine'), 100);
  }

  playError() {
    // Harsh error sound
    this.createBeep(300, 0.2, 'sawtooth');
    setTimeout(() => this.createBeep(250, 0.15, 'sawtooth'), 120);
  }

  playCollapse() {
    // Dramatic collapse sound - low rumble
    this.createBeep(150, 0.5, 'sawtooth');
    setTimeout(() => this.createBeep(100, 0.4, 'sawtooth'), 200);
    setTimeout(() => this.createBeep(80, 0.3, 'sawtooth'), 400);
  }

  playWin() {
    // Victory fanfare
    const notes = [800, 1000, 1200, 1600];
    notes.forEach((freq, index) => {
      setTimeout(() => this.createBeep(freq, 0.4, 'sine'), index * 150);
    });
  }

  // Enable/disable sound
  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
  }
}

// Global sound manager instance
export const soundManager = new SoundManager();

// Auto-initialize on first user interaction
let initialized = false;
const initOnInteraction = async () => {
  if (!initialized) {
    await soundManager.init();
    initialized = true;
    // Remove listeners after first initialization
    document.removeEventListener('click', initOnInteraction);
    document.removeEventListener('keydown', initOnInteraction);
  }
};

document.addEventListener('click', initOnInteraction);
document.addEventListener('keydown', initOnInteraction);

export default soundManager;