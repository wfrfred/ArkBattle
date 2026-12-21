import { isEmpty } from "arkbattle/content/enemies/main-05/bombtail/action.js";
import type { Bombtail } from "arkbattle/content/enemies/main-05/bombtail/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    isEmpty(unit as Bombtail) ? "S1" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "boomb" ? "Default" : undefined;
