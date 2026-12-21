import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import {
    emitContentEvent,
    type State as BattleState,
} from "../../../../../../core/battle/index.js";
import { skillStage, skillStageStarted } from "../../../../../common/actions/event.js";
import { resetAttack } from "../../../../../common/actions/attack.js";
import { createGroupAttack } from "../../../../common/group-attack.js";
import { all, compose, ref, update } from "../../../../../../core/unit/index.js";

import {
    setActivationState,
    type Activation,
    type Definition as SkillDefinition,
} from "../../../../../../core/unit/capability/skill/index.js";

import { sort } from "../../../../../../core/common/collection/order.js";

import { stun } from "../../../../../../core/effects/abnormal/index.js";
import { duration, install, remove, type Effect } from "../../../../../../core/effect/index.js";
import type { Parameters } from "../parameters.js";

import type { Ref } from "../../../../../../core/common/ref.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import * as vitality from "../../../../../../core/unit/capability/vitality/index.js";
import * as offense from "../../../../../../core/unit/capability/offense/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import type { createNormal } from "../attack.js";
import type { Mudrock } from "../unit.js";
import { createShelter } from "./shelter.js";

const shelterStage = 0;
const awakeStage = 1;

type S3State =
    | {
          readonly [skillStage]: typeof shelterStage;
          readonly shelterEndsAtTick: number;
          readonly effect: Ref<Effect> | null;
      }
    | { readonly [skillStage]: typeof awakeStage };

export function shelterEndsAtTick(active: Activation | null) {
    if (active?.lifecycle !== "ACTIVE" || !("shelterEndsAtTick" in active.state)) {
        return undefined;
    }

    return active.state.shelterEndsAtTick as number;
}

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    normal: ReturnType<typeof createNormal>,
) {
    const special = createGroupAttack(
        "mudrock/s3",
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 34,
            triggers: [{ type: "RELEASE", offsetTicks: 17 }],
            minScale: 0.1,
            maxScale: null,
        },
        () => (left, right) => left.ref.id - right.ref.id,
    );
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

    function shelterState(startedAtTick: number, effect: Ref<Effect> | null): S3State {
        return {
            [skillStage]: shelterStage,
            shelterEndsAtTick: startedAtTick + shelterTicks,
            effect,
        };
    }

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
            initialize: (battle) => ({
                state: shelterState(battle.tick, null),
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
                    ? setActivationState(
                          battle,
                          identity,
                          shelterState(self.startedAtTick, installed.value),
                      )
                    : battle;
            },
            onTick(battle, host, self) {
                if (
                    self.state[skillStage] !== shelterStage ||
                    battle.tick < self.state.shelterEndsAtTick
                ) {
                    return battle;
                }

                const identity = ref(self);
                battle = setActivationState(battle, identity, { [skillStage]: awakeStage });
                battle = emitContentEvent(battle, skillStageStarted, {
                    activation: identity,
                    index: awakeStage,
                });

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
                if (self.state[skillStage] === awakeStage) {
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
                    self.skill.definition === definition &&
                    active.lifecycle === "ACTIVE" &&
                    skillStage in active.state &&
                    active.state[skillStage] === awakeStage
                        ? [special.id]
                        : [],
            };
        },
    };
}
