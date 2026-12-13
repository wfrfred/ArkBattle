import type { State } from "../../../../../core/battle/index.js";
import { targetApplied } from "../../../../../core/battle/resource/hp/damage/index.js";
import { heal } from "../../../../../core/battle/resource/hp/healing/index.js";
import { chance } from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { chain, topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { shelter } from "../../../../../core/effects/protection/index.js";
import { fromTiles, type Range } from "../../../../../core/geometry/range.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living, canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { all, setHook, removeHook, update } from "../../../../../core/unit/index.js";
import { hatred } from "../../../../common/targeting.js";
import type { Target } from "../action.js";
import { counter } from "./counter.js";
import type { Parameters } from "./parameters.js";
import type { Haruka } from "./unit.js";

const id = "haruka/bubble";
const permanent = {
    enabled: true,
    resistable: false,
    durable: false,
    expiration: { type: "INFINITE" },
} as const;

function covered(battle: State, target: Ref<Target>) {
    return effects
        .forHost(battle, target)
        .some((e) => e.definition.id === id && e.lifecycle !== "ENDING");
}

export function candidates(
    battle: State,
    source: Haruka,
    origin: Target,
    range: Range,
    count: number,
    exclude: Ref<Target> | null,
) {
    return topK(
        all(battle)
            .filter(living)
            .filter(isPresent)
            .filter(side(source.side.value))
            .filter(hasLayer)
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(allowsRestrictions(battle, source))
            .filter(targeting.inRange(origin.position, range))
            .filter((unit) => ref(unit) !== exclude && !covered(battle, ref(unit))),
        count,
        chain(targeting.hpRatio, hatred(battle)),
    ).map(ref);
}

function enhance(
    battle: State,
    source: Ref<Haruka>,
    host: Ref<Target>,
    bubble: Ref<effects.Effect>,
    activation: skills.ActivationRef,
    ratio: number,
) {
    return effects.install(battle, host, shelter(ratio), {
        ...permanent,
        source,
        scopes: [bubble, activation],
    }).state;
}

export function enhanceExisting(
    battle: State,
    source: Ref<Haruka>,
    active: skills.ActivationRef,
    ratio: number,
) {
    for (const target of all(battle).filter(living).map(ref).toArray()) {
        if (active.get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }

        const bubble = effects
            .forHost(battle, target)
            .find((e) => e.source === source && e.definition.id === id && e.lifecycle === "ACTIVE");
        if (bubble) {
            battle = enhance(battle, source, target, ref(bubble), active, ratio);
        }
    }

    return battle;
}

function burst(
    battle: State,
    source: Ref<Haruka>,
    target: Ref<Target>,
    power: number,
    p: Parameters,
) {
    if (p.burst) {
        const owner = source.get(battle);
        const live = owner?.lifecycle === "ACTIVE";
        battle = heal(battle, {
            source: live ? source : null,
            target,
            parameters: {
                power: live ? resolveAttack(battle, owner) : power,
                multiplier: p.burst.scale,
            },
        }).state;
        const bonus = p.burst.sp;
        if (bonus) {
            const roll = chance(battle, bonus.probability);
            battle = roll.state;
            const unit = target.get(battle);
            if (roll.value && unit?.lifecycle === "ACTIVE" && skills.hasSkill(unit)) {
                battle = skills.recover(battle, ref(unit), "EXTERNAL", bonus.amount).state;
            }
        }
    }

    const owner = source.get(battle),
        origin = target.get(battle);
    if (p.skill.type !== "S1" || owner?.skill.activation?.lifecycle !== "ACTIVE" || !origin) {
        return battle;
    }

    const next = candidates(battle, owner, origin, fromTiles(p.skill.spread, "RIGHT"), 1, target);

    return give(battle, source, next, p);
}

function bubble(source: Ref<Haruka>, power: number, p: Parameters) {
    const s = p.skill;
    const definition: effects.Definition<object, Target> = {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const key = ref(self);
            const host = self.ref.host;
            battle = update(
                battle,
                host,
                setHook(targetApplied, {
                    id: `@effect/${self.id}/pop`,
                    priority: 0,
                    invoke(battle, { application, request }) {
                        const enemy = request.source,
                            attacker = enemy?.get(battle);
                        if (
                            application.hpLoss <= 0 ||
                            !enemy ||
                            !attacker ||
                            !side("ENEMY")(attacker)
                        ) {
                            return { state: battle, value: undefined };
                        }
                        if (
                            s.type === "S3" &&
                            source.get(battle)?.skill.activation?.lifecycle === "ACTIVE"
                        ) {
                            battle = counter(battle, source, enemy, s);
                        }

                        const current = key.get(battle);
                        if (
                            current?.lifecycle === "ACTIVE" &&
                            current.expiration.type === "INFINITE"
                        ) {
                            battle = effects.setExpiration(battle, key, {
                                type: "DEADLINE",
                                tick: battle.tick + p.delayTicks,
                            });
                        }

                        return { state: battle, value: undefined };
                    },
                }),
            );
            const active = source.get(battle)?.skill.activation;

            return s.type === "S3" && active?.lifecycle === "ACTIVE"
                ? enhance(battle, source, host, key, ref(active), p.shelter * s.shelterScale)
                : battle;
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(targetApplied, `@effect/${self.id}/pop`)),
        onEnd: (battle, self, reason) =>
            reason === "EXPIRED" ? burst(battle, source, self.ref.host, power, p) : battle,
    };

    return effects.composeEffect(definition, [shelter(p.shelter)]);
}

export function give(
    battle: State,
    source: Ref<Haruka>,
    targets: readonly Ref<Target>[],
    p: Parameters,
) {
    for (const host of targets) {
        const owner = source.get(battle);
        if (owner?.lifecycle !== "ACTIVE") {
            break;
        }
        if (!canReceiveHp(battle, host) || covered(battle, host)) {
            continue;
        }

        battle = effects.install(battle, host, bubble(source, resolveAttack(battle, owner), p), {
            ...permanent,
            source,
            scopes: [],
        }).state;
    }

    return battle;
}
