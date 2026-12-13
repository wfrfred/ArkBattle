import type { State } from "../../../../../core/battle/index.js";
import { targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import { chance } from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { hasEffectiveLevitate, levitate } from "../../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    all,
    compose,
    entered,
    optional,
    ref,
    tick,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { filterTag, side } from "../../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { initialChange } from "../../../common/card.js";
import type { Parameters } from "./parameters.js";

const flying = targeting.inLayers(["AIR"]);

export function judgment(fire: Parameters["fire"]) {
    if (!fire) {
        return Hooks.empty();
    }

    return Hooks.empty().set(sourceFormula, {
        id: "irene/judgment",
        priority: 0,
        invoke(battle, { request }, value) {
            if (value.type !== "PHYSICAL" || request.nature !== "DAMAGE") {
                return { state: battle, value };
            }

            const target = request.target;
            if (!hasEffectiveLevitate(battle, target) && !flying(target.get(battle)!)) {
                const roll = chance(battle, fire.chance);
                battle = roll.state;

                if (!roll.value) {
                    return { state: battle, value };
                }
            }

            const { penetration } = value;

            return {
                state: battle,
                value: {
                    ...value,
                    penetration: {
                        ...penetration,
                        proportional: penetration.proportional + fire.penetration,
                    },
                },
            };
        },
    });
}

export function airKill(sp: Parameters["refund"]) {
    if (sp === null) {
        return Hooks.empty();
    }

    const delayed: effects.Definition<object, Unit & skills.SkillCapability> = {
        id: "irene/refund",
        group: null,
        initialize: () => ({}),
        onEnd: (battle, self, reason) =>
            reason === "EXPIRED" ? skills.modify(battle, self.ref.host, sp, false).state : battle,
    };
    const mark: effects.Definition<object, Unit & skills.SkillCapability> = {
        id: "irene/air-kill",
        group: { type: "UNIQUE", id: "irene/air-kill" },
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            const host = self.ref.host;
            if (reason !== "CANCELLED" || host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return effects.install(battle, host, delayed, {
                source: host,
                scopes: [],
                expiration: effects.duration(3),
                enabled: true,
                durable: false,
                resistable: false,
            }).state;
        },
    };

    return Hooks.empty().set(targetKilled, {
        id: mark.id,
        priority: 0,
        invoke(battle, { killer, unit }) {
            const owner = killer?.get(battle);
            if (
                owner &&
                skills.hasSkill(owner) &&
                owner.skill.activation?.lifecycle === "ACTIVE" &&
                // targetKilled runs after the host enters ENDING. Its departure snapshot
                // still records active levitation even if ground binding won the layer.
                (flying(unit) ||
                    (hasLayer(unit) &&
                        unit.layer.contributions.some((entry) => entry.id === levitate.id)))
            ) {
                battle = effects.install(battle, ref(owner), mark, {
                    source: killer,
                    scopes: [ref(owner.skill.activation)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: false,
                    resistable: false,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}

const swordId = "irene/purification";

function boost(id: string, sword: NonNullable<Parameters["sword"]>) {
    return compose(
        optional(
            actions.hasAction,
            actions.setSpeedContribution({
                id,
                group: null,
                value: [modifier({ addition: sword.speed })],
            }),
        ),
        optional(
            offense.hasOffense,
            offense.setAttackContribution({
                id,
                group: null,
                value: [modifier({ multiplier: sword.attack })],
            }),
        ),
    );
}

export function passive(sword: Parameters["sword"]) {
    return sword === null ? null : initialChange(swordId, boost(swordId, sword));
}

export function purification(sword: Parameters["sword"]) {
    if (!sword) {
        return Hooks.empty();
    }

    const base = boost(swordId, sword);
    const id = "irene/seamonster";
    const extra = boost(id, sword);
    const clear = compose(
        optional(actions.hasAction, actions.removeSpeedContribution(id)),
        optional(offense.hasOffense, offense.removeAttackContribution(id)),
    );

    function refresh(battle: State, self: Unit) {
        const sea = all(battle)
            .filter(living)
            .filter(isPresent)
            .filter(side("ENEMY"))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .some(filterTag("seamonster"));
        const active =
            actions.hasAction(self) &&
            self.action.speed.contributions.some((entry) => entry.id === id);

        return {
            state: sea === active ? battle : update(battle, ref(self), sea ? extra : clear),
            value: undefined,
        };
    }

    return Hooks.empty()
        .set(entered, {
            id: swordId,
            priority: 0,
            invoke(battle, self) {
                const host = ref(self);
                battle = update(battle, host, base);

                return refresh(battle, host.get(battle)!);
            },
        })
        .set(tick, { id, priority: 0, invoke: refresh });
}
