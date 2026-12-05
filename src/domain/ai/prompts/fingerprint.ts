import { AI_FORMAT, AI_FORMAT_VERSION } from '../contract';
import type {
  AiContext,
  AiContextCatalogs,
  AiContextGroup,
  AiContextPerson,
} from '../types';

export type AiFingerprintInput = {
  schemaVersion: number;
  catalogs: AiContextCatalogs;
  groups: AiContextGroup[];
  people: AiContextPerson[];
};

export type PromptTokenState = 'updated' | 'stale';

/**
 * Bumped whenever the generated prompt structure changes, so users are asked to
 * copy the system prompt again even if their catalogs did not change.
 */
export const AI_PROMPT_VERSION = 2;

const compareText = (left: string, right: string): number =>
  left < right ? -1 : left > right ? 1 : 0;

/** 32-bit FNV-1a hash formatted as 8 lowercase hex chars. */
export const fnv1a32 = (value: string): string => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
};

const canonicalCatalogs = (catalogs: AiContextCatalogs) => ({
  recordTypes: catalogs.recordTypes
    .map((entry) => ({ name: entry.name, effect: entry.effect }))
    .sort(
      (left, right) =>
        compareText(left.name, right.name) ||
        compareText(left.effect, right.effect)
    ),
  categories: [...catalogs.categories].sort(compareText),
  paymentMethods: catalogs.paymentMethods
    .map((entry) => ({ name: entry.name, type: entry.type }))
    .sort(
      (left, right) =>
        compareText(left.name, right.name) ||
        compareText(left.type ?? '', right.type ?? '')
    ),
  paymentTypes: [...catalogs.paymentTypes].sort(compareText),
});

const canonicalGroups = (groups: AiContextGroup[]) =>
  groups
    .map((group) => ({
      ref: group.ref,
      name: group.name,
      year: group.year,
      month: group.month,
      periodStart: group.periodStart,
      periodEnd: group.periodEnd,
    }))
    .sort(
      (left, right) =>
        compareText(left.ref, right.ref) ||
        compareText(left.name, right.name)
    );

const canonicalPeople = (people: AiContextPerson[]) =>
  people
    .map((person) => ({
      ref: person.ref,
      name: person.name,
      active: person.active,
    }))
    .sort(
      (left, right) =>
        compareText(left.ref, right.ref) ||
        compareText(left.name, right.name)
    );

/**
 * Stable FNV-1a token of the schema, contract version, catalogs, groups and
 * people. It changes when any contextual name is created or edited.
 */
export const buildPromptToken = (input: AiFingerprintInput): string => {
  const payload = JSON.stringify({
    format: AI_FORMAT,
    formatVersion: AI_FORMAT_VERSION,
    promptVersion: AI_PROMPT_VERSION,
    schemaVersion: input.schemaVersion,
    catalogs: canonicalCatalogs(input.catalogs),
    groups: canonicalGroups(input.groups),
    people: canonicalPeople(input.people),
  });
  return `ai${AI_FORMAT_VERSION}-${fnv1a32(payload)}`;
};

export const buildPromptTokenFromContext = (
  context: AiContext,
  schemaVersion: number
): string =>
  buildPromptToken({
    schemaVersion,
    catalogs: context.catalogs,
    groups: context.groups,
    people: context.people,
  });

export const getPromptTokenState = (
  storedToken: string | null | undefined,
  currentToken: string
): PromptTokenState =>
  storedToken && storedToken === currentToken ? 'updated' : 'stale';

export const isPromptTokenStale = (
  storedToken: string | null | undefined,
  currentToken: string
): boolean => getPromptTokenState(storedToken, currentToken) === 'stale';
