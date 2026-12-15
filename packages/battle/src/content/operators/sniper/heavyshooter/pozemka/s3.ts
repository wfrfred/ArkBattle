import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import { compose, removeHook, setHook } from "../../../../../core/unit/index.js";
import { launcher } from "../attack.js";
import { focused } from "../focus.js";
import { createAttack, timing, typewriterTiming } from "./attack.js";
import { mode } from "./mode.js";
import type { Parameters, Skill } from "./parameters.js";

type S3 = Extract<Skill, { type: "S3" }>;

function accelerate(s: S3 | S3["token"]) {
    return compose(
        setTiles(s.range),
        actions.setIntervalContribution({
            id: s.id,
            group: null,
            value: [modifier({ addition: s.intervalTicks })],
        }),
    );
}

export function createS3(s: S3, { arcY, range, typewriter }: Parameters) {
    const attack = createAttack(
        "pozemka/sharp-pen",
        timing(30, 4),
        launcher("projectile_chr_bgsnow_s3", arcY),
    );
    const token = createAttack(
        "typewriter/sharp-pen",
        typewriterTiming,
        launcher("projectile_chr_bgsnow_subbow_s3", null, s.token.scale),
    );
    const bonus = setHook(sourceFormula, {
        id: s.id,
        priority: 0,
        invoke(battle, { source, request }, parameters) {
            const scale = focused(battle, source, request.target) ? s.frontScale : s.scale;
            const { attack } = parameters;

            return {
                state: battle,
                value: {
                    ...parameters,
                    attack: { ...attack, multiplier: attack.multiplier * scale },
                },
            };
        },
    });

    return {
        operator: mode(
            s,
            {
                trigger: "MANUAL",
                startupTicks: 20,
                duration: { type: "TIME", durationTicks: s.durationTicks },
            },
            attack,
            compose(accelerate(s), bonus),
            compose(
                setTiles(range),
                actions.removeIntervalContribution(s.id),
                removeHook(sourceFormula, s.id),
            ),
        ),
        typewriter: mode(
            s.token,
            { trigger: "CONTENT" },
            token,
            accelerate(s.token),
            compose(setTiles(typewriter.range), actions.removeIntervalContribution(s.token.id)),
        ),
    };
}
