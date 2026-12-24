import { SLOT_LABEL, SLOTS } from '../../core/meals';
import type { MealSlot } from '../../core/types';

export function SlotPicker({ value, onChange }: { value: MealSlot; onChange: (s: MealSlot) => void }) {
  return (
    <div className="segmented inset" role="group" aria-label="Momento del día">
      {SLOTS.map((s) => (
        <button key={s} type="button" aria-pressed={value === s} onClick={() => onChange(s)}>
          {SLOT_LABEL[s]}
        </button>
      ))}
    </div>
  );
}
