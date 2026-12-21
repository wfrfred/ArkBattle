import { walkingBackwards } from "arkbattle/content/enemies/rogue-4/yuan-zai/talent.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    walkingBackwards(battle, unit) ? "Shield_Back" : "Shield";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "show" ? "Shield_Back" : undefined;
