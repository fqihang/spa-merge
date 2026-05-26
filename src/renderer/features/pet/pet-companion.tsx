import { useEffect, useMemo, useState } from "react";
import type { PetNotification, ProductSettings } from "../../../shared/types";
import { defaultPetSettings } from "../../../shared/pet";
import { defaultMergePortalOrigin } from "../../../shared/merge-portal";
import { loadPetNotifications, loadProductSettings, markPetNotification } from "../../api";
import { PetIcon } from "./pet-assets";

export function PetCompanionApp() {
  const [settings, setSettings] = useState<ProductSettings>({
    auto_compile_new_leads: false,
    archive_vault_path: "",
    merge_portal_origin: defaultMergePortalOrigin,
    ...defaultPetSettings
  });
  const [notification, setNotification] = useState<PetNotification | undefined>();

  useEffect(() => {
    let active = true;

    async function tick() {
      const nextSettings = await loadProductSettings();
      if (!active) return;
      setSettings(nextSettings);
      if (!nextSettings.pet_enabled || notification) return;

      const [next] = await loadPetNotifications({ limit: 1 });
      if (!active || !next) return;
      setNotification(next);
      await markPetNotification(next.id, "shown");
    }

    void tick();
    const interval = window.setInterval(() => void tick(), 2500);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [notification]);

  useEffect(() => {
    if (!notification) return;
    const timeout = window.setTimeout(() => {
      void markPetNotification(notification.id, "dismissed");
      setNotification(undefined);
    }, notification.auto_dismiss_ms);
    return () => window.clearTimeout(timeout);
  }, [notification]);

  const body = useMemo(() => notification?.body || "SPA is ready.", [notification]);

  return (
    <main className="pet-companion-surface">
      {notification ? (
        <section className="pet-bubble">
          <strong>{notification.title}</strong>
          <p>{body}</p>
          <div className="pet-bubble-actions">
            <button type="button" onClick={() => void markPetNotification(notification.id, "opened")}>
              Open
            </button>
            <button
              type="button"
              onClick={() => {
                void markPetNotification(notification.id, "dismissed");
                setNotification(undefined);
              }}
            >
              Dismiss
            </button>
          </div>
        </section>
      ) : null}
      <button className="pet-icon-button" type="button" aria-label="SPA Pet">
        <PetIcon persona={settings.pet_persona} size={76} />
      </button>
    </main>
  );
}
