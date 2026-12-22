export interface AiDocument {
  id: string;
  fileName: string;
  text: string;
}

export interface AiFact {
  label: string;
  value: string;
}

export interface AiRequest {
  purpose: 'QA' | 'NOTIFICATION';
  contractCode: string;
  question: string;
  facts: AiFact[];
  documents: AiDocument[];
}

export interface AiCitation {
  documentId: string;
  quote: string;
}

export interface AiOutput {
  answer: string;
  notificationDraft: string | null;
  citations: AiCitation[];
  insufficientEvidence: boolean;
}

export interface AiResponse extends AiOutput {
  provider: 'mock' | 'vertex';
  requiresHumanReview: true;
}
