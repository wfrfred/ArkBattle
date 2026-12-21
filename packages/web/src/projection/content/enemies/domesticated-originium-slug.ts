import { isRunning } from "arkbattle/content/enemies/act36side/domesticated-originium-slug/run.js";
import type { DomesticatedOriginiumSlug } from "arkbattle/content/enemies/act36side/domesticated-originium-slug/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    isRunning(unit as DomesticatedOriginiumSlug) ? "Run" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "start-run" ? "Default" : undefined;
