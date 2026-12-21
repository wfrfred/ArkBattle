import { hasEffectiveEffect } from "arkbattle/core/effects/abnormal/rules.js";
import { ref } from "arkbattle/core/unit/index.js";
import { flight } from "arkbattle/content/enemies/rogue-2/sea-skimmer/flight.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    hasEffectiveEffect(battle, ref(unit), flight) ? "Fly" : "Normal";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "flight-attack" ? "Fly" : "Normal";
