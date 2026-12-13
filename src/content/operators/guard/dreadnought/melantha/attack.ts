import { createSession } from "../session.js";

export function createNormal() {
    const { attack, select } = createSession("normal-attack", {
        type: "SCALED",
        beginTicks: 15,
        durationTicks: 30,
        triggers: [{ type: "RELEASE", offsetTicks: 14 }],
        minScale: 0,
        maxScale: null,
    });

    return { definitions: [attack], select };
}
