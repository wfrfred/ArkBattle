import { digestingMeal } from "arkbattle/content/enemies/act36side/rampaging-maneater/action.js";
import type { RampagingManeater } from "arkbattle/content/enemies/act36side/rampaging-maneater/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    digestingMeal(battle, unit as RampagingManeater) ? "Eat" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "Eat" ? "Eat" : "Default";
