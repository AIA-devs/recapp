export interface RecappLanding {
  recappOrigin?: string;
  tourRecapId?: string;
  viewerKey?: string;
  stages?: string[];
}

export interface PitchStep {
  image?: string;
  alt?: string;
  demo?: string;
}

export interface RecappPitch {
  steps?: Array<PitchStep | null>;
}

export interface RecappDeck {
  key(event: KeyboardEvent): boolean;
  goTo(id: string): void;
  inDemo(): boolean;
}

export interface RecappPitchPlayer {
  enter(): void;
  leave(): void;
}

export interface FrameMessage {
  type?: string;
  from?: string;
  viewer?: boolean;
}

declare global {
  interface Window {
    RECAPP_LANDING?: RecappLanding;
    RECAPP_PITCH?: RecappPitch;
    RecappDeck?: RecappDeck;
    RecappPitchPlayer?: RecappPitchPlayer;
  }
}
