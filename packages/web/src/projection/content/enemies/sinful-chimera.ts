import { hasOriginiumAura } from "arkbattle/content/enemies/main-14/sinful-chimera/aura.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    hasOriginiumAura(battle, unit) ? "Originium" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "arts" ? "Originium" : "Default";
