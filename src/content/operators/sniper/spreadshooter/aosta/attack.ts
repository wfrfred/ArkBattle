import { createAttack, type Attachment } from "../attack.js";
import type { Parameters } from "./parameters.js";
import { bleedingAttachment } from "./talent.js";

export function createNormal(talent: Parameters["talent"]) {
    const attachments: readonly Attachment[] =
        talent === null ? [] : [bleedingAttachment(talent, 1)];

    return createAttack(
        "normal-attack",
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 70,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 20 }],
        },
        attachments,
    );
}
