import type { ColorOption } from '../../lib/catalog';

interface ColorPickerProps {
  readonly colors: ColorOption[];
  readonly selected: ColorOption;
  readonly onSelect: (colorKey: string) => void;
}

export const ColorPicker = ({ colors, selected, onSelect }: ColorPickerProps) => (
  <div className="nm-rise nm-d4 flex flex-col gap-3">
    <div className="flex items-baseline justify-between">
      <span className="nm-label">Color</span>
      <span className="text-sm font-semibold">{selected.colorName}</span>
    </div>
    <div className="flex gap-3.5">
      {colors.map((c) => {
        const on = c.colorKey === selected.colorKey;
        return (
          <button
            key={c.colorKey}
            type="button"
            className={`nm-sw nm-press ${on ? 'on' : ''}`}
            aria-label={`Color ${c.colorName}`}
            aria-pressed={on}
            onClick={() => onSelect(c.colorKey)}
          >
            <span
              className="nm-sw-in"
              style={{ background: `linear-gradient(135deg, ${c.colorHex} 50%, #E8E1D8 50%)` }}
            />
          </button>
        );
      })}
    </div>
  </div>
);
