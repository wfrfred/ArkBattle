import {
    flightStarted,
    pursuitResumed,
    returnedHome,
    returnStarted,
} from "arkbattle/content/operators/guard/fighter/bellone/s3/event.js";
import { isPursuing } from "arkbattle/content/operators/guard/fighter/bellone/s3/movement.js";
import type { Bellone } from "arkbattle/content/operators/guard/fighter/bellone/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    isPursuing(unit as Bellone) ? "S3_Resapwn" : null;

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "bellone/pursuit" ? "S3_Resapwn" : null;

export const register: NonNullable<PresentationModule["register"]> = (on) => {
    on(flightStarted, ({ host }, output) => {
        output.transition(host, "FLIGHT");
    });
    on(returnStarted, ({ host }, output) => {
        output.transition(host, "RETURN");
    });
    on(returnedHome, ({ host }, output) => {
        output.transition(host, "S3_Restore");
    });
    on(pursuitResumed, ({ host }, output) => {
        output.transition(host, "S3_Resapwn");
    });
};
