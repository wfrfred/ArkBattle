import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import { ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { create as attack, createPrepared, faceTarget } from "../../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { damageTargets, healTargets } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { spores } from "./spores.js";
import type { Podenco } from "./unit.js";

const heal = createBolt<Podenco, { readonly power: number }>(
    "projectile_chr_podego_s1",
    5,
    (battle, host, target, data) => {
        const source = host.get(battle);
        const request = {
            source: source === undefined ? null : host,
            target,
            parameters: {
                power: source === undefined ? data.power : resolveAttack(battle, source),
                multiplier: 1,
            },
        };

        return healing.applyHealing(request, healing.calculateHealing(battle, request, null), null)
            .state;
    },
);

export function createCast(s: Extract<Parameters["skill"], { type: "S2" }>) {
    const launch = spores(s);
    const timing: AttackSpeedTiming = {
        type: "ATTACK_SPEED",
        beginTicks: 0,
        durationTicks: 33,
        triggers: [{ type: "RELEASE", offsetTicks: 21 }],
        minScale: 0.1,
        maxScale: 1,
    };

    return createPrepared<object, { readonly position: WorldPosition }, Podenco>({
        id: "cast-spores",
        tags: [],
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const targets = damageTargets(battle, host.get(battle)!);
            const position = targets[0]?.get(battle)?.position;

            return {
                state: battle,
                value: position === undefined ? null : { targets, timing, data: { position } },
            };
        },
        onStart: faceTarget,
        output: (battle, host, self) =>
            launch(battle, host, self.state.targets[0], self.state.data.position),
        onEnd(battle, host, _self, _action, end) {
            const active = host.get(battle)!.skill.activation;

            if (active?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return end.type === "FINISHED"
                ? skills.finish(battle, ref(active))
                : skills.cancel(battle, ref(active), end.reason);
        },
    });
}

export function createHeal() {
    return attack<Podenco>({
        id: "normal-heal",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 33,
            triggers: [{ type: "RELEASE", offsetTicks: 21 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: (battle, host) => ({
            state: battle,
            value: healTargets(battle, host.get(battle)!),
        }),
        onStart: faceTarget,
        output: (battle, host, shot) =>
            heal(battle, host, shot.state.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
            }),
    });
}
