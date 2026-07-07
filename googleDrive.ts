// ----------------------------------------------------
// WEB AUDIO SYNTHESIZED SOUND SYSTEM
// Procedural audio generation for zero-dependency real-time effects
// ----------------------------------------------------

class AudioSystem {
  private ctx: AudioContext | null = null;
  private isAllowed = false;

  // Sound nodes for looping audio
  private engineOsc: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;

  private driftOsc: OscillatorNode | null = null;
  private driftGain: GainNode | null = null;

  private scrapeOsc: OscillatorNode | null = null;
  private scrapeGain: GainNode | null = null;

  // Initialize and unlock the context (must be called from a user gesture)
  public init() {
    if (this.isAllowed && this.ctx) return true;

    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return false;

      this.ctx = new AudioContextClass();
      this.isAllowed = true;
      
      // Resume context if suspended (common in browsers)
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }

      this.playChime(); // Play high-tech startup chime on authorization
      return true;
    } catch (e) {
      console.error("Failed to initialize Web Audio system:", e);
      return false;
    }
  }

  public isUnlocked() {
    return this.isAllowed && this.ctx && this.ctx.state === "running";
  }

  // Web Audio Context reference
  public getContext() {
    return this.ctx;
  }

  // Play high-tech startup authorization power-up sound
  public playChime() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    try {
      // Powerful startup engine rev + dramatic code sweep
      const sweepOsc = this.ctx.createOscillator();
      const sweepGain = this.ctx.createGain();
      
      sweepOsc.type = "sawtooth";
      sweepOsc.frequency.setValueAtTime(80, now);
      sweepOsc.frequency.exponentialRampToValueAtTime(320, now + 0.4);
      sweepOsc.frequency.exponentialRampToValueAtTime(100, now + 0.8);

      sweepGain.gain.setValueAtTime(0.08, now);
      sweepGain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

      sweepOsc.connect(sweepGain);
      sweepGain.connect(this.ctx.destination);
      sweepOsc.start(now);
      sweepOsc.stop(now + 0.8);

      // High crisp notification synth
      const synthOsc = this.ctx.createOscillator();
      const synthGain = this.ctx.createGain();
      synthOsc.type = "sine";
      synthOsc.frequency.setValueAtTime(587.33, now + 0.2); // D5
      synthOsc.frequency.setValueAtTime(880.00, now + 0.35); // A5
      synthOsc.frequency.setValueAtTime(1174.66, now + 0.5); // D6

      synthGain.gain.setValueAtTime(0, now);
      synthGain.gain.setValueAtTime(0.12, now + 0.2);
      synthGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

      synthOsc.connect(synthGain);
      synthGain.connect(this.ctx.destination);
      synthOsc.start(now + 0.2);
      synthOsc.stop(now + 1.2);
    } catch (e) {
      console.warn("Startup chime error:", e);
    }
  }

  // Play snappy high-contrast menu hover/click beep
  public playClick(pitch: "low" | "medium" | "high" = "medium") {
    if (!this.ctx || !this.isAllowed) return;
    
    // Ensure active context
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }

    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      const freq = pitch === "low" ? 220 : pitch === "high" ? 880 : 440;
      osc.frequency.setValueAtTime(freq, now);
      
      // Slight pitch sweep down for clickable satisfaction
      osc.frequency.exponentialRampToValueAtTime(freq * 0.7, now + 0.08);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch (e) {
      // Suppress minor audio glitches
    }
  }

  // Play deep synthesized crash/damage sound based on collision intensity
  public playCrash(intensity: number) {
    if (!this.ctx || !this.isAllowed) return;
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    try {
      const now = this.ctx.currentTime;
      const duration = Math.min(1.0, 0.15 + intensity * 0.1);
      
      // Low bass rumble
      const rumbleOsc = this.ctx.createOscillator();
      const rumbleGain = this.ctx.createGain();
      rumbleOsc.type = "triangle";
      rumbleOsc.frequency.setValueAtTime(100, now);
      rumbleOsc.frequency.linearRampToValueAtTime(35, now + duration);
      
      rumbleGain.gain.setValueAtTime(Math.min(0.40, intensity * 0.15), now);
      rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      
      rumbleOsc.connect(rumbleGain);
      rumbleGain.connect(this.ctx.destination);
      rumbleOsc.start(now);
      rumbleOsc.stop(now + duration);

      // Mid metal crunch
      const crunchOsc = this.ctx.createOscillator();
      const crunchGain = this.ctx.createGain();
      const crunchFilter = this.ctx.createBiquadFilter();
      
      crunchOsc.type = "sawtooth";
      crunchOsc.frequency.setValueAtTime(220, now);
      crunchOsc.frequency.linearRampToValueAtTime(70, now + duration * 0.8);
      
      crunchFilter.type = "bandpass";
      crunchFilter.frequency.setValueAtTime(400, now);
      crunchFilter.frequency.exponentialRampToValueAtTime(100, now + duration * 0.82);
      crunchFilter.Q.setValueAtTime(6.0, now);

      crunchGain.gain.setValueAtTime(Math.min(0.30, intensity * 0.10), now);
      crunchGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.85);

      crunchOsc.connect(crunchFilter);
      crunchFilter.connect(crunchGain);
      crunchGain.connect(this.ctx.destination);
      crunchOsc.start(now);
      crunchOsc.stop(now + duration * 0.90);

      // High crisp crunch snap
      const snapOsc = this.ctx.createOscillator();
      const snapGain = this.ctx.createGain();
      snapOsc.type = "sawtooth";
      snapOsc.frequency.setValueAtTime(650, now);
      snapOsc.frequency.setValueAtTime(120, now + 0.05);

      snapGain.gain.setValueAtTime(Math.min(0.25, intensity * 0.08), now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

      snapOsc.connect(snapGain);
      snapGain.connect(this.ctx.destination);
      snapOsc.start(now);
      snapOsc.stop(now + 0.08);
    } catch (e) {
      console.warn("Crash audio system error:", e);
    }
  }

  // Play metallic upgrade socket sound for custom vehicle tuning
  public playUpgrade() {
    if (!this.ctx || !this.isAllowed) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.15);
      osc.frequency.setValueAtTime(800, now + 0.15);
      osc.frequency.exponentialRampToValueAtTime(1200, now + 0.35);

      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    } catch (e) {}
  }

  // Start continuous engine noise loop
  public startEngine() {
    if (!this.ctx || !this.isAllowed) return;
    if (this.engineOsc) return; // Already running

    try {
      const now = this.ctx.currentTime;
      
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineGain = this.ctx.createGain();
      this.filterNode = this.ctx.createBiquadFilter();

      // Primary sawtooth osc for raw exhaust raspiness
      this.engineOsc.type = "sawtooth";
      this.engineOsc.frequency.setValueAtTime(45, now);

      // Secondary triangle oscillator for sub-octave rumble & thickness
      this.engineOsc2.type = "triangle";
      this.engineOsc2.frequency.setValueAtTime(22.5, now);

      // Biquad lowpass filter to form realistic exhaust muffler resonances
      this.filterNode.type = "lowpass";
      this.filterNode.frequency.setValueAtTime(180, now);
      this.filterNode.Q.setValueAtTime(4.0, now); // Higher Q for nice throaty resonance

      this.engineGain.gain.setValueAtTime(0.02, now); // Quiet base volume

      this.engineOsc.connect(this.filterNode);
      this.engineOsc2.connect(this.filterNode);
      this.filterNode.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);

      this.engineOsc.start(now);
      this.engineOsc2.start(now);
    } catch (e) {
      console.error("Error starting engine synthesis:", e);
    }
  }

  // Dynamically map current racer speeds/accelerations to synth engine frequency/filter
  public updateEnginePitch(speed: number, isAccelerating: boolean) {
    if (!this.ctx || !this.engineOsc || !this.engineOsc2 || !this.filterNode || !this.engineGain) return;

    try {
      const now = this.ctx.currentTime;
      const absSpeed = Math.abs(speed);
      
      // Sophisticated multi-gear transmission simulation!
      // This produces extremely realistic pitch rises, drops on shifts, and higher gear hums
      let gear = 1;
      let gearSpeed = absSpeed;
      let gearRange = 25;
      let baseFreq = 40;

      if (absSpeed < 25) {
        gear = 1;
        gearSpeed = absSpeed;
        gearRange = 25;
        baseFreq = 35;
      } else if (absSpeed < 55) {
        gear = 2;
        gearSpeed = absSpeed - 25;
        gearRange = 30;
        baseFreq = 42;
      } else if (absSpeed < 85) {
        gear = 3;
        gearSpeed = absSpeed - 55;
        gearRange = 30;
        baseFreq = 48;
      } else {
        gear = 4;
        gearSpeed = absSpeed - 85;
        gearRange = 45; // Caps out high speed
        baseFreq = 54;
      }

      const gearProgress = Math.min(1.0, gearSpeed / gearRange);
      // Pitch sweeps up from 1.0 to 2.4 inside each gear
      const gearPitchMultiplier = 1.0 + (gearProgress * 1.4);
      
      // Calculate final target frequencies
      let targetFreq = baseFreq * gearPitchMultiplier;
      if (isAccelerating) {
        targetFreq += 18; // Extra load frequency under acceleration
      }
      
      // Sub-harmonic tracking
      const targetFreq2 = targetFreq * 0.5;

      // Filter frequency: opens up as engine revs higher to let the high-frequency "scream" through
      const targetFilter = 150 + (targetFreq * 4.5) + (isAccelerating ? 150 : 0);
      
      // Volume increases under heavy throttle and higher speeds
      const targetGainVal = 0.015 + Math.min(0.045, absSpeed * 0.0008) + (isAccelerating ? 0.025 : 0);

      // Apply target values with tailored time constants to avoid audio popping
      this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.05);
      this.engineOsc2.frequency.setTargetAtTime(targetFreq2, now, 0.06);
      this.filterNode.frequency.setTargetAtTime(targetFilter, now, 0.07);
      this.engineGain.gain.setTargetAtTime(targetGainVal, now, 0.04);
    } catch (e) {}
  }

  // Stop continuous engine noise loop
  public stopEngine() {
    try {
      if (this.engineOsc) {
        this.engineOsc.stop();
        this.engineOsc.disconnect();
        this.engineOsc = null;
      }
      if (this.engineOsc2) {
        this.engineOsc2.stop();
        this.engineOsc2.disconnect();
        this.engineOsc2 = null;
      }
      if (this.engineGain) {
        this.engineGain.disconnect();
        this.engineGain = null;
      }
      if (this.filterNode) {
        this.filterNode.disconnect();
        this.filterNode = null;
      }
    } catch (e) {}
  }

  // Set tires drift friction squeal active
  public setDriftSqueal(active: boolean) {
    if (!this.ctx || !this.isAllowed) return;

    if (active) {
      if (this.driftOsc) return; // already active
      try {
        const now = this.ctx.currentTime;
        this.driftOsc = this.ctx.createOscillator();
        this.driftGain = this.ctx.createGain();

        // High frequency triangle/saw for brutal screeching
        this.driftOsc.type = "triangle";
        this.driftOsc.frequency.setValueAtTime(320, now);
        
        // Add frequency modulation (vibrato) to simulate tyre slip rhythm
        const modOsc = this.ctx.createOscillator();
        const modGain = this.ctx.createGain();
        modOsc.frequency.setValueAtTime(35, now); // 35Hz vibration
        modGain.gain.setValueAtTime(40, now); // swing pitch up/down by 40Hz
        
        modOsc.connect(modGain);
        modGain.connect(this.driftOsc.frequency);

        this.driftGain.gain.setValueAtTime(0.045, now);

        this.driftOsc.connect(this.driftGain);
        this.driftGain.connect(this.ctx.destination);

        modOsc.start(now);
        this.driftOsc.start(now);

        // Keep reference to modOsc nested inside driftOsc dynamically
        (this.driftOsc as any).modReference = modOsc;
      } catch (err) {}
    } else {
      if (!this.driftOsc) return;
      try {
        const now = this.ctx.currentTime;
        const currentGain = this.driftGain;
        const currentOsc = this.driftOsc;
        
        // Fade out slightly to make it smoother
        if (currentGain) {
          currentGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        }
        
        setTimeout(() => {
          try {
            if (currentOsc) {
              currentOsc.stop();
              currentOsc.disconnect();
              if ((currentOsc as any).modReference) {
                (currentOsc as any).modReference.stop();
                (currentOsc as any).modReference.disconnect();
              }
            }
            if (currentGain) {
              currentGain.disconnect();
            }
          } catch (ex) {}
        }, 110);

        this.driftOsc = null;
        this.driftGain = null;
      } catch (e) {}
    }
  }

  // Set scraping metallic rattle active
  public setScrapeRattle(active: boolean, intensity: number = 1.0) {
    if (!this.ctx || !this.isAllowed) return;

    if (active) {
      if (this.scrapeOsc) {
        // Just update gain/parameters if already active
        try {
          const now = this.ctx.currentTime;
          const targetVol = 0.055 * Math.min(1.5, intensity);
          this.scrapeGain?.gain.setTargetAtTime(targetVol, now, 0.08);
          if (this.scrapeOsc) {
            const targetFreq = 580 + intensity * 80;
            this.scrapeOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
          }
        } catch (ex) {}
        return;
      }
      try {
        const now = this.ctx.currentTime;
        this.scrapeOsc = this.ctx.createOscillator();
        this.scrapeGain = this.ctx.createGain();

        // High frequency saw/square for harsh metal scraping rattle
        this.scrapeOsc.type = "sawtooth";
        this.scrapeOsc.frequency.setValueAtTime(580 + intensity * 80, now);
        
        // Add random high-frequency vibrato / rattling modulation to simulate uneven sliding surfaces
        const modOsc = this.ctx.createOscillator();
        const modGain = this.ctx.createGain();
        // Dynamic rattle frequencies (140Hz-240Hz rattle rattling)
        modOsc.frequency.setValueAtTime(140, now);
        modGain.gain.setValueAtTime(120, now);
        
        modOsc.connect(modGain);
        modGain.connect(this.scrapeOsc.frequency);

        this.scrapeGain.gain.setValueAtTime(0.055 * Math.min(1.5, intensity), now);

        // Add a bandpass filter to make it sound like rattling tin/metal plates
        const metalFilter = this.ctx.createBiquadFilter();
        metalFilter.type = "bandpass";
        metalFilter.frequency.setValueAtTime(1800, now);
        metalFilter.Q.setValueAtTime(4.0, now);

        this.scrapeOsc.connect(metalFilter);
        metalFilter.connect(this.scrapeGain);
        this.scrapeGain.connect(this.ctx.destination);

        modOsc.start(now);
        this.scrapeOsc.start(now);

        (this.scrapeOsc as any).modReference = modOsc;
      } catch (err) {}
    } else {
      if (!this.scrapeOsc) return;
      try {
        const now = this.ctx.currentTime;
        const currentGain = this.scrapeGain;
        const currentOsc = this.scrapeOsc;
        
        if (currentGain) {
          currentGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        }
        
        setTimeout(() => {
          try {
            if (currentOsc) {
              currentOsc.stop();
              currentOsc.disconnect();
              if ((currentOsc as any).modReference) {
                (currentOsc as any).modReference.stop();
                (currentOsc as any).modReference.disconnect();
              }
            }
            if (currentGain) {
              currentGain.disconnect();
            }
          } catch (ex) {}
        }, 130);

        this.scrapeOsc = null;
        this.scrapeGain = null;
      } catch (e) {}
    }
  }
}

export const audioSystem = new AudioSystem();
