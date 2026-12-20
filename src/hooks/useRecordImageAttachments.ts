import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  useRecordImagesRepository,
  type RecordImageAttachment,
} from '@/src/db/repositories';
import {
  deleteRecordImage,
  recordImagePath,
  saveRecordImage,
} from '@/src/db/recordImages';
import { MAX_RECORD_IMAGES } from '@/src/domain/records/images';
import { useConfigs } from '@/src/hooks/useConfigs';
import { useLanguage } from '@/src/lang/LanguageContext';

export type RecordImageItem = {
  key: string;
  uri: string;
  /** Database id and stored name for images already saved. */
  id?: number;
  fileName?: string;
  existing: boolean;
};

export type RecordImageAttachments = {
  items: RecordImageItem[];
  count: number;
  maxReached: boolean;
  error: string | null;
  busy: boolean;
  add: (uris: readonly string[]) => void;
  remove: (key: string) => void;
  clearError: () => void;
  reset: () => void;
  commit: (recordId: number) => Promise<void>;
};

let draftCounter = 0;

const nextDraftKey = (): string => {
  draftCounter += 1;
  return `draft-${draftCounter}`;
};

const toItem = (attachment: RecordImageAttachment): RecordImageItem => ({
  key: `saved-${attachment.id}`,
  uri: recordImagePath(attachment.fileName),
  id: attachment.id,
  fileName: attachment.fileName,
  existing: true,
});

/**
 * Shared state for the images attached to a record. Existing images load when
 * a `recordId` is given; drafts are collected locally and only written to disk
 * and database on `commit`, right after the record itself is saved.
 */
export const useRecordImageAttachments = (
  recordId?: number | null
): RecordImageAttachments => {
  const repository = useRecordImagesRepository();
  const repositoryRef = useRef(repository);
  repositoryRef.current = repository;

  const { t } = useLanguage();
  const [existing, setExisting] = useState<RecordImageItem[]>([]);
  const [drafts, setDrafts] = useState<RecordImageItem[]>([]);
  const [pendingRemovals, setPendingRemovals] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setPendingRemovals([]);
    if (recordId == null) {
      setExisting([]);
      return;
    }
    void repositoryRef
      .current
      .listByRecord(recordId)
      .then((rows) => {
        if (!cancelled) setExisting(rows.map(toItem));
      })
      .catch((cause) => {
        if (__DEV__) console.warn('[record-images] load failed', cause);
        if (!cancelled) setError(t('records.images.loadFailed'));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordId]);

  const visibleExisting = useMemo(
    () => existing.filter((item) => !pendingRemovals.includes(item.id ?? -1)),
    [existing, pendingRemovals]
  );

  const items = useMemo(
    () => [...visibleExisting, ...drafts],
    [visibleExisting, drafts]
  );

  const add = useCallback(
    (uris: readonly string[]) => {
      setError(null);
      const room = MAX_RECORD_IMAGES - items.length;
      const picked = uris.slice(0, Math.max(0, room)).map((uri) => ({
        key: nextDraftKey(),
        uri,
        existing: false,
      }));
      if (picked.length === 0) return;
      setDrafts((current) => [...current, ...picked]);
    },
    [items.length]
  );

  const remove = useCallback(
    (key: string) => {
      setDrafts((current) => current.filter((item) => item.key !== key));
      const target = existing.find((item) => item.key === key);
      if (target?.id != null) {
        const id = target.id;
        setPendingRemovals((ids) => (ids.includes(id) ? ids : [...ids, id]));
      }
    },
    [existing]
  );

  const clearError = useCallback(() => setError(null), []);

  const reset = useCallback(() => {
    setDrafts([]);
    setPendingRemovals([]);
    setError(null);
  }, []);

  const commit = useCallback(
    async (savedRecordId: number) => {
      setBusy(true);
      setError(null);
      const quality = useConfigs.getState().configs.recordImageQuality;
      try {
        for (const id of pendingRemovals) {
          const target = existing.find((item) => item.id === id);
          await repositoryRef.current.softDelete(id);
          if (target?.fileName) deleteRecordImage(target.fileName);
        }
        setPendingRemovals([]);

        const savedNames: string[] = [];
        const failed: RecordImageItem[] = [];
        for (const draft of drafts) {
          try {
            savedNames.push(await saveRecordImage(draft.uri, quality));
          } catch (cause) {
            if (__DEV__) console.warn('[record-images] copy failed', cause);
            failed.push(draft);
          }
        }
        if (savedNames.length > 0) {
          await repositoryRef.current.addMany(savedRecordId, savedNames);
        }
        setDrafts(failed);
        if (failed.length > 0) {
          setError(t('records.images.saveFailed'));
        }
        const rows = await repositoryRef.current.listByRecord(savedRecordId);
        setExisting(rows.map(toItem));
      } catch (cause) {
        if (__DEV__) console.warn('[record-images] commit failed', cause);
        setError(t('records.images.saveFailed'));
      } finally {
        setBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [drafts, existing, pendingRemovals]
  );

  return {
    items,
    count: items.length,
    maxReached: items.length >= MAX_RECORD_IMAGES,
    error,
    busy,
    add,
    remove,
    clearError,
    reset,
    commit,
  };
};
