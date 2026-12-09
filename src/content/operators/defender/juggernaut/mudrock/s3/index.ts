import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../../core/battle/resource/hp/damage/index.js";
import type { State as BattleState } from "../../../../../../core/battle/state.js";
import { melee } from "../../../../../common/targeting.js";
import {
    roundHit,
    create as createAttack,
    faceTarget,
    resetAttack,
    type Attack,
} from "../../../../../common/actions/attack.js";
import { ref as executionRef } from "../../../../../../core/unit/capability/action/index.js";
import { all, compose, ref, update } from "../../../../../../core/unit/index.js";

import {
    setActivationState,
    type Definition as SkillDefinition,
} from "../../../../../../core/unit/capability/skill/index.js";

import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import { sort } from "../../../../../../core/common/collection/order.js";

import { stun } from "../../../../../../core/effects/abnormal/index.js";
import { duration, install, remove, type Effect } from "../../../../../../core/effect/index.js";
import type { Parameters } from "../parameters.js";

import type { Ref } from "../../../../../../core/common/ref.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import * as vitality from "../../../../../../core/unit/capability/vitality/index.js";
import * as offense from "../../../../../../core/unit/capability/offense/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import { type AttackHost, type createNormal } from "../attack.js";
import type { Mudrock } from "../unit.js";
import { createShelter } from "./shelter.js";

function createAttackS3(): Attack<object, object, AttackHost> {
    return createAttack<AttackHost>({
        id: "mudrock/s3",
        hitType: "PHYSICAL",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 34,
            triggers: [{ type: "RELEASE", offsetTicks: 17 }],
            minScale: 0.1,
            maxScale: null,
        },
        onStart: faceTarget,
        applyWay: "MELEE",
        select(battle, source) {
            const self = source.get(battle);
            if (self === undefined) {
                return { state: battle, value: [] };
            }

            return {
                state: battle,
                value: melee(
                    battle,
                    self,
                    self.range.tiles,
                    Math.max(1, blocker.resolveCapacity(self.definition.blocker, self.blocker)),
                    (left, right) => left.ref.id - right.ref.id,
                ),
            };
        },
        output(battle, host, self) {
            const execution = executionRef(self);

            for (const target of self.state.round.targets) {
                const attacker = host.get(battle);
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    attacker?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                if (!vitality.canReceiveHp(battle, target)) {
                    continue;
                }

                const request = createRequest({
                    attackHit: roundHit(self.state.round),
                    source: host,
                    target,
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: offense.resolveAttack(battle, attacker) },
                    },
                });
                battle = applyDamage(request, calculateDamage(battle, request, null), null).state;
            }

            return battle;
        },
    });
}

type S3State =
    | { readonly phase: "SHELTER"; readonly effect: Ref<Effect> | null }
    | { readonly phase: "AWAKE" };

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    normal: ReturnType<typeof createNormal>,
) {
    const special = createAttackS3();
    const {
        id,
        range,
        sp,
        cost,
        shelterTicks,
        durationTicks,
        attack,
        defense,
        interval,
        stunTicks,
    } = skill;
    const shelter = createShelter(skill);
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: defense })],
        }),
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ multiplier: interval })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
        actions.removeIntervalContribution(id),
    );

    const definition: SkillDefinition<object, S3State, Mudrock> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            requirement: cost,
            cost,
            initialize: () => ({
                state: { phase: "SHELTER", effect: null },
                duration: { type: "TIME", durationTicks },
            }),
            onStart(battle, host, self) {
                const identity = ref(self);
                const installed = install(battle, host, shelter, {
                    source: host,
                    scopes: [identity],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                });
                battle = installed.state;

                return identity.get(battle)?.lifecycle === "ACTIVE"
                    ? setActivationState(battle, identity, {
                          phase: "SHELTER",
                          effect: installed.value,
                      })
                    : battle;
            },
            onTick(battle, host, self) {
                if (
                    self.state.phase !== "SHELTER" ||
                    battle.tick < self.startedAtTick + shelterTicks
                ) {
                    return battle;
                }

                const identity = ref(self);
                battle = setActivationState(battle, identity, { phase: "AWAKE" });

                if (self.state.effect !== null) {
                    battle = remove(battle, self.state.effect);
                }
                if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = resetAttack(update(battle, host, bonus), host, special);
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    identity.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const targets = sort(
                    all(battle)
                        .filter(targeting.damage(source)(battle))
                        .filter(targeting.inCategories(["DEFAULT"]))
                        .filter(targeting.inLayers(["GROUND"]))
                        .filter(
                            targeting.inRange(
                                source.position,
                                fromTiles(range, source.occupancy.direction),
                            ),
                        ),
                    (left, right) => left.ref.id - right.ref.id,
                ).map(ref);

                for (const target of targets) {
                    if (
                        identity.get(battle)?.lifecycle !== "ACTIVE" ||
                        host.get(battle)?.lifecycle !== "ACTIVE"
                    ) {
                        break;
                    }

                    const enemy = target.get(battle);
                    if (enemy?.lifecycle !== "ACTIVE" || !vitality.isAlive(enemy)) {
                        continue;
                    }

                    battle = install(battle, target, stun, {
                        source: host,
                        scopes: [],
                        resistable: true,
                        durable: false,
                        expiration: duration(stunTicks),
                        enabled: true,
                    }).state;
                }

                return battle;
            },
            onEnd(battle, host, self) {
                if (self.state.phase === "AWAKE") {
                    return resetAttack(update(battle, host, clear), host, normal);
                }

                return self.state.effect === null ? battle : resetAttack(battle, host, normal);
            },
        },
    };

    return {
        action: special,
        definition,
        select: (battle: BattleState, self: Mudrock) => {
            const active = self.skill.activation;
            if (active === null) {
                return { state: battle, value: [normal.id] };
            }

            return {
                state: battle,
                value:
                    active.lifecycle === "ACTIVE" && (active.state as S3State).phase === "AWAKE"
                        ? [special.id]
                        : [],
            };
        },
    };
}
