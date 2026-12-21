import { hasThrown } from "arkbattle/content/enemies/act30side/catapult/action.js";
import type { Catapult } from "arkbattle/content/enemies/act30side/catapult/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    hasThrown(unit as Catapult) ? "Normal" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "melee" ? "Normal" : "Default";
