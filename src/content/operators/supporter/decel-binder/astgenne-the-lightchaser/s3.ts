import type { State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { chain, topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import {
    create as attack,
    faceTarget,
    resetAttack,
    roundHit,
} from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { contactAura } from "../../../../common/aura.js";
import { hatred } from "../../../../common/targeting.js";
import { createProjectile } from "../action.js";
import { inModeRange, timing, type Target } from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Astgenne } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

const linkId = "astgenne-the-lightchaser/link";
const interval = secondsToTicks(0.1);

function linked(battle: State, source: Ref<Astgenne>, target: Unit) {
    return effects
        .forHost(battle, ref(target))
        .some(
            (effect) =>
                effect.definition.id === linkId &&
                effect.source === source &&
                effect.lifecycle === "ACTIVE",
        );
}

function targets(battle: State, owner: Astgenne, count: number) {
    return topK(
        inModeRange(battle, owner).filter((target) => linked(battle, ref(owner), target)),
        count,
        hatred(battle),
    ).map(ref);
}

function pulse(power: number): effects.Definition<object, Target> {
    return {
        id: "astgenne-the-lightchaser/link-damage",
        group: null,
        initialize: () => ({}),
        onTick(battle, self) {
            battle = effects.remove(battle, ref(self));

            return damage.deal(
                battle,
                damage.createRequest({
                    source: null,
                    target: self.ref.host,
                    applyWay: "NONE",
                    attackHit: null,
                    parameters: { type: "ARTS", attack: { power } },
                }),
            ).state;
        },
    };
}

function links(source: Ref<Astgenne>, skill: Skill) {
    const marker: effects.Definition<{ readonly locked: boolean }, Target> = {
        id: linkId,
        group: null,
        initialize: () => ({ locked: false }),
        onEnable(battle, self) {
            const identity = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(damage.beforeReceive, {
                    id: `@effect/${self.id}/link`,
                    priority: 0,
                    accepts: (state, { request, basis }, pending) =>
                        pending.type !== "CANCELLED" &&
                        request.nature !== "LOSS" &&
                        basis.type === "ARTS" &&
                        request.source?.get(state) !== undefined &&
                        identity.get(state)?.state.locked === false,
                    invoke(state, { basis }, pending) {
                        const owner = source.get(state);
                        const other =
                            owner?.lifecycle === "ACTIVE"
                                ? targets(state, owner, skill.maxTargets).find(
                                      (target) => target !== self.ref.host,
                                  )
                                : undefined;
                        if (other) {
                            state = effects.setState(state, identity, { locked: true });
                            state = effects.install(
                                state,
                                other,
                                pulse(basis.power * skill.share),
                                {
                                    source,
                                    scopes: [],
                                    enabled: true,
                                    resistable: false,
                                    durable: false,
                                    expiration: effects.duration(interval),
                                },
                            ).state;

                            if (identity.get(state)) {
                                state = effects.setState(state, identity, { locked: false });
                            }
                        }

                        return { state, value: pending };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(damage.beforeReceive, `@effect/${self.id}/link`),
            ),
    };

    return contactAura(
        "astgenne-the-lightchaser/links",
        marker,
        (battle, owner: Astgenne) =>
            topK(
                inModeRange(battle, owner),
                skill.maxTargets,
                chain(
                    (a: Unit, b: Unit) =>
                        Number(linked(battle, source, b)) - Number(linked(battle, source, a)),
                    hatred(battle),
                ),
            ),
        (battle, owner, target): target is Target => targeting.damage(owner)(battle)(target),
        { firstDelayTicks: interval, intervalTicks: interval },
    );
}

export function createS3(skill: Skill, slowTicks: number, normalId: string) {
    const opening = startup.create("astgenne-the-lightchaser/s3-begin", 8);
    const launch = createProjectile(
        { id: "projectile_chr_halo2_s3", warmupTicks: 0, flightTicks: secondsToTicks(0.517) },
        slowTicks,
    );
    const linkedAttack = attack<Astgenne>({
        id: "astgenne-the-lightchaser/s3",
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "ARTS",
        period: { type: "ATTACK_SPEED" },
        timing: timing(36, 12),
        onStart: faceTarget,
        select: (battle, host) => ({
            state: battle,
            value: targets(battle, host.get(battle)!, skill.maxTargets),
        }),
        output(battle, host, self) {
            const attackHit = roundHit(self.state.round);

            for (const target of targets(battle, host.get(battle)!, skill.maxTargets)) {
                const owner = host.get(battle);
                if (
                    owner?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = launch(battle, host, target, {
                    attack: offense.resolveAttack(battle, owner),
                    attackHit,
                });
            }

            return battle;
        },
    });
    const bonus = compose(
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setIntervalContribution({
            id: skill.id,
            group: null,
            value: [modifier({ addition: skill.intervalDeltaTicks })],
        }),
        setTiles(skill.range),
    );
    const definition: Definition<object, object, Astgenne> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = update(battle, host, bonus);
                const activation = ref(self);
                if (activation.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = effects.install(battle, host, links(host, skill), {
                    source: host,
                    scopes: [activation],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state;

                return activation.get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, linkedAttack)
                    : battle;
            },
            onEnd(battle, host) {
                const tiles = host.get(battle)!.definition.range.tiles;
                battle = update(
                    battle,
                    host,
                    compose(
                        offense.removeAttackContribution(skill.id),
                        actions.removeIntervalContribution(skill.id),
                        setTiles(tiles),
                    ),
                );

                return resetAttack(battle, host, normalId);
            },
        },
    };

    return { attack: linkedAttack, skill: definition, opening };
}
