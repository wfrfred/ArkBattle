import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { create, faceTarget, resetAttack } from "../../../../common/actions/attack.js";
import { create as startup } from "../../../../common/actions/startup.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { select, skillTiming, strike } from "./attack.js";
import { blessing } from "./blessing.js";
import type { Parameters } from "./parameters.js";
import type { Pallas } from "./unit.js";

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    normal: string,
    front: Parameters["front"],
) {
    const { id, cost, sp } = skill;
    const opening = startup("pallas/blessing-opening", 15);
    const attack = create<Pallas>({
        ...normalMeleeSlot,
        id: "pallas/blessing-attack",
        timing: skillTiming,
        hitType: "PHYSICAL",
        onStart: faceTarget,
        select: select(skill.targets),
        output: strike(1),
    });
    const bonus = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const clear = offense.removeAttackContribution(id);
    const aura = blessing(skill, front);
    const definition = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = resetAttack(update(battle, host, bonus), host, attack);

                return install(battle, host, aura, {
                    source: host,
                    scopes: [ref(self)],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    } satisfies Definition<object, object, Pallas>;

    return { opening, attack, skill: definition };
}
