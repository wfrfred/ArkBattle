import { isEnhanced } from "arkbattle/content/enemies/act34side/current-envoy/execution.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    isEnhanced(battle, unit) ? "1" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "execute-shell" ? "Default" : undefined;
