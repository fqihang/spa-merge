import type { ProductSettings } from "../../../shared/types";
import { petPersonas } from "../../../shared/pet";
import { PetIcon } from "./pet-assets";

type PetSettingsPanelProps = {
  settings: ProductSettings;
  saving: boolean;
  onPatch: (patch: Partial<ProductSettings>) => void;
  onShowPet: () => void;
  onHidePet: () => void;
};

export function PetSettingsPanel({ settings, saving, onPatch, onShowPet, onHidePet }: PetSettingsPanelProps) {
  return (
    <section className="brain-section pet-settings-panel">
      <div className="brain-section-head">
        <div>
          <span className="type-pill type-idea">Pet</span>
          <h2>Desktop companion</h2>
        </div>
        <div className="pet-settings-actions">
          <button className="mini-button" type="button" disabled={saving} onClick={onShowPet}>
            Summon Pet
          </button>
          <button className="mini-button" type="button" disabled={saving} onClick={onHidePet}>
            Hide Pet
          </button>
        </div>
      </div>

      <label className="settings-toggle-row">
        <input
          type="checkbox"
          checked={settings.pet_enabled}
          disabled={saving}
          onChange={(event) => onPatch({ pet_enabled: event.target.checked })}
        />
        <span>
          <strong>Show desktop Pet</strong>
          <small>Pet appears as a small desktop companion and confirms successful captures with auto-dismissing bubbles.</small>
        </span>
      </label>

      <div className="pet-persona-grid" role="radiogroup" aria-label="Pet persona">
        {petPersonas.map((persona) => {
          const selected = settings.pet_persona === persona;
          return (
            <button
              className={selected ? "pet-persona-card active" : "pet-persona-card"}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={saving}
              key={persona}
              onClick={() => onPatch({ pet_persona: persona })}
            >
              <PetIcon persona={persona} size={58} />
              <span>
                <strong>{persona === "assistant_boy" ? "Assistant Boy" : "Assistant Girl"}</strong>
                <small>{selected ? "Selected" : "Same behavior, different icon"}</small>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
