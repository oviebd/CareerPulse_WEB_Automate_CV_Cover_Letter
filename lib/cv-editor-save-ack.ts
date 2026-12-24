import type { CVProfile } from '@/types';
import type { CVEditorState } from '@/lib/cv-editor-state';

export type PostSaveAck =
  | { kind: 'snapshot_only'; savedSnapshot: string }
  | { kind: 'keep_edits'; savedSnapshot: string; editorState: CVEditorState };

/**
 * After a save. What is in the editor always wins: the reply only knows the text
 * from when the save started, and people may have typed more since. Only the
 * name comes from the reply, because saving can give a CV its first real name.
 */
export function resolvePostSaveAck(
  currentSnap: string,
  snapshotSaved: string,
  updated: CVProfile,
  currentEditorState: CVEditorState
): PostSaveAck {
  if (currentSnap === snapshotSaved) {
    return { kind: 'snapshot_only', savedSnapshot: snapshotSaved };
  }
  return {
    kind: 'keep_edits',
    savedSnapshot: snapshotSaved,
    editorState: { ...currentEditorState, name: updated.name || currentEditorState.name },
  };
}
