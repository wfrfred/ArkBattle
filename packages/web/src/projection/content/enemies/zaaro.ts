import { isSecondPhase, type Zaaro } from "arkbattle/content/enemies/act21side/zaaro/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    isSecondPhase(unit as Zaaro) ? "M2" : "M1";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId, variant }) =>
    variant === "DOUBLE_STRIKE" || actionId === "WildCalling" ? "M2" : "M1";
