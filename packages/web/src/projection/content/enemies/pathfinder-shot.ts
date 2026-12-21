import {
    hasExecution,
    type ActionCapability,
} from "arkbattle/core/unit/capability/action/index.js";
import { ref, type Unit } from "arkbattle/core/unit/index.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    hasExecution(battle, ref(unit as Unit & ActionCapability), "headshot") ? "HeadShot" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "headshot" ? "HeadShot" : "Default";
