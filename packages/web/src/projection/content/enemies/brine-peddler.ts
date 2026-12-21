import { carriesBarrel } from "arkbattle/content/enemies/act39side/brine-peddler/action.js";
import type { BrinePeddler } from "arkbattle/content/enemies/act39side/brine-peddler/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    carriesBarrel(unit as BrinePeddler) ? "M1" : "M2";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "BlockedBoom" || actionId === "normal-attack" ? "M2" : undefined;
