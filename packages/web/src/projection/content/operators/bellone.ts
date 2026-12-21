import { isContentEvent } from "arkbattle/core/battle/index.js";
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

export const transition: NonNullable<PresentationModule["transition"]> = (event) => {
    if (isContentEvent(event, flightStarted)) {
        return { host: event.payload.host, mode: "FLIGHT" };
    }
    if (isContentEvent(event, returnStarted)) {
        return { host: event.payload.host, mode: "RETURN" };
    }
    if (isContentEvent(event, returnedHome)) {
        return { host: event.payload.host, mode: "S3_Restore" };
    }
    if (isContentEvent(event, pursuitResumed)) {
        return { host: event.payload.host, mode: "S3_Resapwn" };
    }

    return undefined;
};
