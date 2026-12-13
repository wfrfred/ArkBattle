import { createSession } from "../session.js";

export function createNormal(id = "normal-attack") {
    return createSession(id, {
        type: "SCALED",
        beginTicks: 5,
        durationTicks: 45,
        triggers: [{ type: "RELEASE", offsetTicks: 26 }],
        minScale: 0,
        maxScale: null,
    });
}
