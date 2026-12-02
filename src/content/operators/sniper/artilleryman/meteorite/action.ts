import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { createWithState, faceTarget } from "../../../../common/actions/attack.js";
import { hatred, rangeDamageCandidates } from "../../../../common/targeting.js";

import type { Parameters } from "./parameters.js";
import type { Meteorite } from "./unit.js";
import * as projectile from "./projectile.js";
import { sampler } from "./talent.js";

export function targets(battle: BattleState, unit: Meteorite, preferAir: boolean) {
    const compare = hatred(battle);

    return topK(
        rangeDamageCandidates(battle, unit, {
            origin: unit.position,
            range:
                unit.occupancy.direction === null
                    ? []
                    : fromTiles(unit.range.tiles, unit.occupancy.direction),
            layers: ["GROUND", "AIR"],
            categories: ["DEFAULT"],
        }),
        1,
        (a, b) =>
            (preferAir ? Number(b.layer.type === "AIR") - Number(a.layer.type === "AIR") : 0) ||
            compare(a, b),
    ).map(ref);
}

interface Shot {
    readonly starting: boolean;
    readonly activation: skills.ActivationRef | null;
}

export function createNormal(parameters: Parameters) {
    const { skill, penetration, talent } = parameters;
    const ordinary = projectile.normal(penetration);
    const enhanced = skill.type === "S1" ? projectile.enhanced(penetration, skill.scale) : ordinary;
    const sampleTalent = sampler(talent);
    const activate: (
        battle: BattleState,
        host: Ref<Meteorite>,
    ) => ReturnType<typeof skills.activate> =
        skill.type === "S1"
            ? (battle: BattleState, host: Ref<Meteorite>) =>
                  skills.activate(battle, ref(host.get(battle)!.skill), null)
            : (battle: BattleState) => ({ state: battle, value: null });

    return createWithState<object, Shot, Meteorite>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 29,
            releaseTicks: 8,
            minScale: 0.1,
            maxScale: 1,
        },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({ state, value: { starting: true, activation: null } }),
        select: (battle, host) => ({
            state: battle,
            value: targets(battle, host.get(battle)!, false),
        }),
        onStart(battle, host, self) {
            const result = activate(battle, host);
            battle = result.state;
            const current = ref(self).get(battle);
            if (current?.lifecycle !== "ACTIVE" || host.get(battle)?.lifecycle !== "ACTIVE") {
                return result.value === null ? battle : skills.finish(battle, result.value);
            }

            battle = actions.setExecutionState(battle, ref(current), {
                ...current.state,
                data: { starting: false, activation: result.value },
            });

            return faceTarget(battle, host, current);
        },
        output(battle, host, self) {
            const sampled = sampleTalent(battle);
            const launch = self.state.data.activation === null ? ordinary : enhanced;

            return launch(sampled.state, host, self.state.targets[0], sampled.value);
        },
        onEnd: (battle, _host, self) =>
            self.state.data.activation === null
                ? battle
                : skills.finish(battle, self.state.data.activation),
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
                releaseTicks: 12,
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

export function accepts(
    battle: BattleState,
    host: Ref<Meteorite>,
    normal: ReturnType<typeof createNormal>,
) {
    return host.get(battle)!.action.actions.get(normal)!.execution?.state.data.starting === true;
}
