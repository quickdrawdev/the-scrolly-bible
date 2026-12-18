import { tick, type HapticStrength } from '../lib/haptics'
import { TEXT_SCALE_MAX, TEXT_SCALE_MIN, useSettings, type ThemeSetting } from '../lib/settings'
import { Panel } from './Panel'

type Props = {
  onClose: () => void
  onAbout: () => void
}

export function SettingsPanel({ onClose, onAbout }: Props) {
  const { settings, update } = useSettings()

  return (
    <Panel title="Settings" onClose={onClose}>
      <section className="settings-group">
        <h3 className="settings-heading">Appearance</h3>

        <div className="setting">
          <span className="setting-label" id="theme-label">Theme</span>
          <Segmented<ThemeSetting>
            labelledBy="theme-label"
            value={settings.theme}
            options={[
              ['dark', 'Dark'],
              ['light', 'Light'],
              ['system', 'System'],
            ]}
            onChange={(theme) => update({ theme })}
          />
        </div>

        <div className="setting">
          <label className="setting-label" htmlFor="text-size">
            Text size <span className="setting-value">{Math.round(settings.textScale * 100)}%</span>
          </label>
          <div className="slider-row">
            <span aria-hidden="true" className="slider-a small">A</span>
            <input
              id="text-size"
              type="range"
              min={TEXT_SCALE_MIN}
              max={TEXT_SCALE_MAX}
              step={0.05}
              value={settings.textScale}
              onChange={(e) => update({ textScale: Number(e.target.value) })}
              aria-valuetext={`${Math.round(settings.textScale * 100)} percent`}
            />
            <span aria-hidden="true" className="slider-a large">A</span>
          </div>
          <p className="text-preview">In the beginning was the Word, and the Word was with God, and the Word was God.</p>
        </div>
        <div className="setting setting-row">
          <span className="setting-label" id="red-letters-label">
            Words of Jesus in red
          </span>
          <button
            type="button"
            role="switch"
            className="switch"
            aria-checked={settings.redLetters}
            aria-labelledby="red-letters-label"
            onClick={() => update({ redLetters: !settings.redLetters })}
          >
            <span className="switch-knob" />
          </button>
        </div>
      </section>

      <section className="settings-group">
        <h3 className="settings-heading">Feel</h3>
        <div className="setting setting-row">
          <span className="setting-label" id="haptics-label">
            Tick on each verse
          </span>
          <button
            id="haptics"
            type="button"
            role="switch"
            className="switch"
            aria-checked={settings.haptics}
            aria-labelledby="haptics-label"
            onClick={() => {
              update({ haptics: !settings.haptics })
              if (!settings.haptics) void tick(settings.hapticStrength)
            }}
          >
            <span className="switch-knob" />
          </button>
        </div>
        {settings.haptics && (
          <div className="setting">
            <span className="setting-label" id="strength-label">Strength</span>
            <Segmented<HapticStrength>
              labelledBy="strength-label"
              value={settings.hapticStrength}
              options={[
                ['light', 'Light'],
                ['medium', 'Medium'],
              ]}
              onChange={(hapticStrength) => {
                update({ hapticStrength })
                void tick(hapticStrength)
              }}
            />
          </div>
        )}
      </section>

      <section className="settings-group">
        <button type="button" className="settings-link" onClick={onAbout}>
          About &amp; Credits
          <span aria-hidden="true">›</span>
        </button>
      </section>
    </Panel>
  )
}

type SegmentedProps<T extends string> = {
  labelledBy: string
  value: T
  options: [T, string][]
  onChange: (value: T) => void
}

function Segmented<T extends string>({ labelledBy, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className="segmented" role="radiogroup" aria-labelledby={labelledBy}>
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={v === value}
          className={v === value ? 'is-selected' : ''}
          onClick={() => onChange(v)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
