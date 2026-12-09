import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { roundToEven } from "../../../../../core/common/math.js";
import * as modifier from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as rng from "../../../../../core/battle/rng.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    removeAttackContribution,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { roundHit, createPrepared } from "../../../../common/actions/attack.js";
import type { createNormal } from "./attack.js";
import { release } from "./projectile.js";
import type { Parameters, Volcano } from "./parameters.js";
import type { Eyjafjalla } from "./unit.js";

function createAction(parameters: Parameters, skill: Volcano) {
    const releaseVolcano = release("projectile_amgoat_s3", 6, parameters.penetration);

    function sample(battle: BattleState, host: Ref<Eyjafjalla>) {
        const unit = host.get(battle)!;

        const targets = rng.sample(
            battle,
            all(battle)
                .filter(targeting.damage(unit)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(
                        unit.position,
                        fromTiles(unit.range.tiles, unit.occupancy.direction),
                    ),
                ),
            skill.maxTargets,
        );

        return {
            state: targets.state,
            value: targets.value.map(ref),
        };
    }

    return createPrepared<object, { readonly volley: readonly Ref<Unit & Vitality>[] }, Eyjafjalla>(
        {
            id: "eyjafjalla/volcano",
            normalAttack: true,
            applyWay: "RANGED",
            period: { type: "ATTACK_SPEED" },
            initialize: (state) => ({ state, value: {} }),
            prepare(battle, host) {
                const trigger = sample(battle, host);
                const targets = trigger.value.slice(0, 1);
                if (targets.length === 0) {
                    return { state: trigger.state, value: null };
                }

                const cast = sample(trigger.state, host);
                // The mode has an empty animation key. Its OnAttack wait expires at the cached period.
                const windupTicks = Math.max(
                    1,
                    roundToEven(actions.resolveAttackPeriod(host.get(cast.state)!)),
                );

                return {
                    state: cast.state,
                    value: {
                        hitType: "ARTS",
                        targets,
                        timing: {
                            type: "FIXED",
                            durationTicks: windupTicks + 1,
                            triggers: [{ type: "RELEASE", offsetTicks: windupTicks }],
                        },
                        data: { volley: cast.value },
                    },
                };
            },
            output(battle, host, self) {
                const [primary] = self.state.round.targets;
                const { volley } = self.state.round.data;
                // The cast preserves its original input when the independent selector misses it.
                const targets = volley.includes(primary)
                    ? volley
                    : [...volley.slice(0, -1), primary];

                for (const target of targets) {
                    battle = releaseVolcano(battle, host, target, roundHit(self.state.round));
                }

                return battle;
            },
        },
    );
}

function switchMode(battle: BattleState, host: Ref<Eyjafjalla>, previous: string, next: string) {
    const action = host.get(battle)?.action.actions.get(previous);
    if (action?.execution?.lifecycle === "ACTIVE") {
        battle = actions.cancel(battle, actions.ref(action.execution), "INTERRUPTED");
    }

    const current = host.get(battle)?.action.actions.get(next);

    return current === undefined ? battle : actions.clearCooldown(battle, actions.ref(current));
}

function createSkill(
    skill: Volcano,
    normal: ReturnType<typeof createNormal>,
    attack: ReturnType<typeof createAction>,
) {
    const key = skill.id;

    return {
        id: key,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            requirement: skill.cost,
            cost: skill.cost,
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host) {
                battle = update(
                    battle,
                    host,
                    compose(
                        setAttackContribution({
                            id: key,
                            group: null,
                            value: [modifier.create({ multiplier: skill.attackBonus })],
                        }),
                        actions.setIntervalContribution({
                            id: key,
                            group: null,
                            value: [
                                modifier.create({
                                    addition: skill.baseAttackTimeDelta * TICKS_PER_SECOND,
                                }),
                            ],
                        }),
                        setTiles(skill.range),
                    ),
                );

                return switchMode(battle, host, normal.id, attack.id);
            },
            onEnd(battle, host) {
                const unit = host.get(battle);
                if (unit === undefined) {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    compose(
                        removeAttackContribution(key),
                        actions.removeIntervalContribution(key),
                        setTiles(unit.definition.range.tiles),
                    ),
                );

                return switchMode(battle, host, attack.id, normal.id);
            },
        },
    } satisfies Definition<object, object, Eyjafjalla>;
}

export function createS3(
    parameters: Parameters,
    skill: Volcano,
    normal: ReturnType<typeof createNormal>,
) {
    const action = createAction(parameters, skill);

    return { action, skill: createSkill(skill, normal, action) };
}
