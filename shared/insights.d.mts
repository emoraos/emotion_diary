export interface Emotion {
  tag: string;
  intensity: number | null;
  confidence: number | null;
  source?: string;
  duration?: number;
}
export interface AnalysisInput {
  source: string;
  status: string;
  summary?: string;
  speaker_intent?: { label: string } | null;
  custom?: Record<string, unknown>;
  segments?: {
    start_seconds: number;
    end_seconds: number;
    primary_tag?: string;
    label?: string;
    confidence?: number | null;
    explanation?: string;
    emotions?: {
      tag: string;
      intensity?: number | null;
      confidence?: number | null;
    }[];
  }[];
}
export interface InsightNote {
  id: string;
  date: string;
  createdAt: string;
  own?: boolean;
  draft?: boolean;
  demo?: boolean;
  type?: string;
  title?: string;
  body?: string;
  mood?: string | null;
  manualMood?: boolean;
  analysis?: AnalysisInput | null;
  selfReport?: {
    tags: string[];
    reflection: string;
    supportPreference: string;
  } | null;
}
export interface Count {
  tag: string;
  count: number;
  noteIds: string[];
}
export const UNKNOWN_TAG: RegExp;
export const MOOD_LABELS: Record<string, string>;
export function cleanTags(values: unknown): string[];
export function customList(
  analysis: AnalysisInput | null | undefined,
  key: string,
): string[];
export function entryReading(note: InsightNote): {
  summary: string;
  events: string[];
  needs: string[];
  actions: string[];
  question: string;
  timeline: {
    index: number;
    tag: string;
    start: number | null;
    end: number | null;
    excerpt: string;
    excerptSource: string;
  }[];
};
export function hasCompletedAnalysis(note: InsightNote): boolean;
export function aggregateEmotions(
  analysis: AnalysisInput | null | undefined,
): Emotion[];
export function noteEmotions(note: InsightNote): Emotion[];
export function calendarEmotions(
  notes: InsightNote[],
): Map<string, { date: string; noteIds: string[]; tags: string[] }>;
export function searchNotes<T extends InsightNote>(
  notes: T[],
  query: string,
): T[];
export function relatedNotes<T extends InsightNote>(
  note: T,
  notes: T[],
): { note: T; matches: string[] }[];
export function buildReview<T extends InsightNote>(
  notes: T[],
  endDate: string,
  length?: number,
): {
  startDate: string;
  endDate: string;
  entries: T[];
  recordedDays: number;
  withEmotions: number;
  emotions: Count[];
  topics: Count[];
  actions: Count[];
};
