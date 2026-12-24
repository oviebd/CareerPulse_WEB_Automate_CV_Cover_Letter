'use client';

import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

export function UnsavedLeaveModal({
  isOpen,
  onClose,
  onDiscard,
  onSaveAndLeave,
  saving = false,
  entityLabel = 'document',
}: {
  isOpen: boolean;
  onClose: () => void;
  onDiscard: () => void;
  onSaveAndLeave: () => void;
  saving?: boolean;
  /** What is being edited, such as "CV" or "cover letter". */
  entityLabel?: string;
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Save your changes?">
      <p className="text-sm text-[var(--color-text-secondary)]">
        If you leave now without saving, your latest changes to this {entityLabel} are lost.
      </p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>
          Keep editing
        </Button>
        <Button variant="secondary" size="sm" onClick={onDiscard} disabled={saving}>
          Leave without saving
        </Button>
        <Button
          variant="primary"
          size="sm"
          loading={saving}
          disabled={saving}
          onClick={onSaveAndLeave}
        >
          Save and leave
        </Button>
      </div>
    </Modal>
  );
}
