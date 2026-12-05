import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    createPrepared,
    createWithState,
    faceTarget,
    type PreparedDefinition,
} from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hatred, rangeDamageCandidates } from "../../../../common/targeting.js";

import type { Parameters } from "./parameters.js";
import type { Meteorite } from "./unit.js";
import * as projectile from "./projectile.js";
import { sampler } from "./talent.js";

function candidates(battle: BattleState, unit: Meteorite) {
    return rangeDamageCandidates(battle, unit, {
        origin: unit.position,
        range:
            unit.occupancy.direction === null
                ? []
                : fromTiles(unit.range.tiles, unit.occupancy.direction),
        layers: ["GROUND", "AIR"],
        categories: ["DEFAULT"],
    });
}

export function targets(battle: BattleState, unit: Meteorite, preferAir: boolean) {
    const compare = hatred(battle);

    return topK(
        candidates(battle, unit),
        1,
        (a, b) =>
            (preferAir ? Number(b.layer.type === "AIR") - Number(a.layer.type === "AIR") : 0) ||
            compare(a, b),
    ).map(ref);
}

const normalSlot = {
    id: "normal-attack",
    tags: [ATTACK_BEHAVIOR],
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    initialize: (state) => ({ state, value: {} }),
} satisfies Pick<
    PreparedDefinition<object, object, Meteorite>,
    "id" | "tags" | "period" | "applyWay" | "initialize"
>;

function shot(
    launch: ReturnType<typeof projectile.normal>,
    sampleTalent: ReturnType<typeof sampler>,
) {
    return {
        prepare(battle, host) {
            return {
                state: battle,
                value: {
                    targets: targets(battle, host.get(battle)!, false),
                    timing: {
                        type: "ATTACK_SPEED",
                        beginTicks: 0,
                        durationTicks: 29,
                        triggers: [{ type: "RELEASE", offsetTicks: 8 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                    data: {},
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const sampled = sampleTalent(battle);

            return launch(sampled.state, host, self.state.targets[0], sampled.value);
        },
    } satisfies Pick<
        PreparedDefinition<object, object, Meteorite>,
        "prepare" | "onStart" | "output"
    >;
}

export function createNormal(parameters: Parameters) {
    return createPrepared<object, object, Meteorite>({
        ...normalSlot,
        ...shot(projectile.normal(parameters.penetration), sampler(parameters.talent)),
    });
}

export function createEnhanced(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const { penetration, talent } = parameters;
    const sampleTalent = sampler(talent);

    return replacement.create<object, object, Meteorite>({
        ...normalSlot,
        skill,
        normal: shot(projectile.normal(penetration), sampleTalent),
        enhanced: {
            ...shot(projectile.enhanced(penetration, skill.scale), sampleTalent),
            hasTarget: (battle, unit) => candidates(battle, unit).some(() => true),
        },
    });
}

export function createCast(
    parameters: Parameters,
    s: Extract<Parameters["skill"], { type: "S2" }>,
) {
    const sampleTalent = sampler(parameters.talent);
    const launch = projectile.highExplosive(
        parameters.penetration,
        s.scale,
        s.defense,
        s.debuffTicks,
    );

    return createWithState<object, { readonly activation: skills.ActivationRef | null }, Meteorite>(
        {
            id: "cast-high-explosive",
            tags: [],
            applyWay: "RANGED",
            period: { type: "FIXED", ticks: 0 },
            timing: {
                type: "ATTACK_SPEED",
                beginTicks: 0,
                durationTicks: 31,
                triggers: [{ type: "RELEASE", offsetTicks: 12 }],
                minScale: 0.1,
                maxScale: 1,
            },
            initialize: (state) => ({ state, value: {} }),
            prepare: (state, host) => {
                const active = host.get(state)!.skill.activation;

                return { state, value: { activation: active === null ? null : ref(active) } };
            },
            select: (state, host) => ({
                state,
                value: targets(state, host.get(state)!, true),
            }),
            onStart: faceTarget,
            output(battle, host, self) {
                const sampled = sampleTalent(battle);

                return launch(sampled.state, host, self.state.targets[0], sampled.value);
            },
            onEnd(battle, _host, self, _action, end) {
                const active = self.state.data.activation;
                if (active === null) {
                    return battle;
                }

                return end.type === "FINISHED"
                    ? skills.finish(battle, active)
                    : skills.cancel(battle, active, end.reason);
            },
        },
    );
}
