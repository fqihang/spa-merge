export const petPersonas = ["assistant_boy", "assistant_girl"] as const;

export const petNotificationKinds = ["capture_success", "feature_reminder"] as const;

export const petNotificationSources = [
  "codex",
  "claude_code",
  "seatalk",
  "telegram",
  "obsidian",
  "browser",
  "api",
  "system"
] as const;

export const petNotificationActions = ["open", "dismiss"] as const;

export const defaultPetSettings = {
  pet_enabled: false,
  pet_persona: "assistant_boy" as const,
  pet_capture_bubble_auto_dismiss_ms: 4000,
  pet_future_reminders_enabled: true,
  pet_future_reminder_frequency: "daily" as const
};

export type PetPersona = (typeof petPersonas)[number];
export type PetNotificationKind = (typeof petNotificationKinds)[number];
export type PetNotificationSource = (typeof petNotificationSources)[number];
export type PetNotificationAction = (typeof petNotificationActions)[number];
export type PetFutureReminderFrequency = "daily" | "startup_only" | "off";
