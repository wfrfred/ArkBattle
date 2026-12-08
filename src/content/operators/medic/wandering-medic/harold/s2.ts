import * as ep from "../../../../../core/battle/resource/ep/healing/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveDamageRatio } from "../../../../../core/unit/capability/elemental/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, setHook, removeHook, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createHeal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Harold } from "./unit.js";

const openingTicks = 10;

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    ratio: number,
    normal: Pick<actions.Definition, "id">,
) {
    const attack = createHeal({
        id: "harold/critical-care",
        ratio,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 50,
            triggers: [{ type: "RELEASE", offsetTicks: 18 }],
            minScale: 0.1,
            maxScale: null,
        },
        projectileId: "projectile_chr_harold_2",
        epFirst: true,
    });
    const start = compose(
        actions.setSpeedContribution({
            id: skill.id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        }),
        setHook(ep.output, {
            id: skill.id,
            priority: 0,
            invoke(battle, { request }, amount) {
                const target = request.target.get(battle);

                return {
                    state: battle,
                    value:
                        target !== undefined && resolveDamageRatio(battle, target) > 0.5
                            ? amount * skill.epScale
                            : amount,
                };
            },
        }),
    );
    const end = compose(actions.removeSpeedContribution(skill.id), removeHook(ep.output, skill.id));
    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks + openingTicks },
            }),
            onStart: (battle, host) => resetAttack(battle, host, attack),
            onTick: (battle, host, active) =>
                battle.tick === active.startedAtTick + openingTicks
                    ? update(battle, host, start)
                    : battle,
            onEnd: (battle, host) => resetAttack(update(battle, host, end), host, normal),
        },
    } satisfies Definition<object, object, Harold>;

    const select: NonNullable<Harold["definition"]["action"]["select"]> = (battle, self) => {
        const active = self.skill.activation;
        if (active?.lifecycle !== "ACTIVE") {
            return { state: battle, value: [normal.id] };
        }

        return {
            state: battle,
            value: battle.tick < active.startedAtTick + openingTicks ? [] : [attack.id],
        };
    };

    return { attack, skill: definition, select };
}
