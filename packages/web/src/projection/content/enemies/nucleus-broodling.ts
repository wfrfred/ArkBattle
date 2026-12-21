import { awake } from "arkbattle/content/enemies/act34side/nucleus-broodling/talent.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    awake(battle, unit) ? "1" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "normal-attack" ? "1" : undefined;
