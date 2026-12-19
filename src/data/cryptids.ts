import { CryptidRecord, InvestigationStatus } from '../types';
import { CRYPTIDS_AMERICAS } from './cryptidsAmericas';
import { CRYPTIDS_WORLD } from './cryptidsWorld';

export const CRYPTIDS: CryptidRecord[] = [...CRYPTIDS_AMERICAS, ...CRYPTIDS_WORLD];

export const ALL_INVESTIGATION_STATUSES: InvestigationStatus[] = [
  'Folklore and mythology',
  'Historically documented reports',
  'Eyewitness reports',
  'Disputed evidence',
  'Unexplained reports',
  'Likely misidentification',
  'Confirmed hoax',
  'Previously unidentified, now scientifically recognized',
  'Extinct species survival claims',
  'Insufficient documentation',
  'Under review',
];

export function getCryptidById(id: string): CryptidRecord | undefined {
  return CRYPTIDS.find((c) => c.id === id);
}

export function getCryptidOfTheDay(date = new Date()): CryptidRecord {
  const dayIndex = Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86_400_000);
  const featured = CRYPTIDS.filter((c) => c.featured || c.popular);
  return featured[Math.abs(dayIndex) % featured.length] ?? CRYPTIDS[0];
}
