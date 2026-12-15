import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { sluggish } from "../../../../../core/effects/abnormal/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { createRelease, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import { contactAura } from "../../../../common/aura.js";
import { impact } from "../action.js";
import { swordTargets } from "./attack.js";
import type { RefreshContacts } from "./module.js";
import type { Parameters } from "./parameters.js";
import type { Qiubai } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

export function createS2(skill: Skill, refresh: RefreshContacts) {
    const { id, range } = skill;
    const area = (source: Qiubai) => fromTiles(range, source.occupancy.direction);
    const select = (battle: BattleState, source: Qiubai) =>
        swordTargets(battle, source, area(source), ["GROUND"]).toArray();
    const sword = createRelease<object, { readonly targets: ReturnType<typeof select> }, Qiubai>({
        id: "qiubai/sword-split",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare: (battle, host) => ({
            state: battle,
            value: {
                timing: {
                    type: "FIXED",
                    durationTicks: 35,
                    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
                },
                hitType: "ARTS",
                data: { targets: select(battle, host.get(battle)!) },
            },
        }),
        output(battle, host, self) {
            for (const target of self.state.round.data.targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = effects.install(battle, target, sluggish, {
                    source: host,
                    scopes: [],
                    expiration: effects.duration(secondsToTicks(1.2)),
                    enabled: true,
                    durable: false,
                    resistable: false,
                }).state;
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = impact(battle, host, target, {
                    attackHit: roundHit(self.state.round),
                    type: "ARTS",
                    way: "MELEE",
                    power: offense.resolveAttack(battle, source),
                    scale: skill.openingScale,
                });
            }

            return battle;
        },
        onEnd(battle, host, self, _action, end) {
            battle = update(battle, host, actions.removeRestriction(id));

            return skills.completeStartup(battle, ref(host.get(battle)!.skill), ref(self), end)
                .state;
        },
    });
    const opening: typeof sword = {
        ...sword,
        onStart(battle, host, self, action) {
            battle = update(
                battle,
                host,
                actions.setRestriction({
                    id,
                    group: null,
                    value: { allows: (_battle, { definition }) => !definition.normalAttack },
                }),
            );

            battle = actions.cancelForUnit(
                battle,
                host,
                "MODE_CHANGED",
                (_battle, { definition }) => definition.normalAttack,
            );

            return sword.onStart!(battle, host, self, action);
        },
    };
    const aura = contactAura(
        "qiubai/sword-aura",
        sluggish,
        (battle, source: Qiubai) =>
            all(battle).filter(targeting.inRange(source.position, area(source))),
        (battle, source, target): target is Unit =>
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND"])(target) &&
            targeting.damage(source)(battle)(target),
    );
    const bonus = compose(
        setTiles(range),
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
    );
    const clear = offense.removeAttackContribution(id);
    const definition: skills.Definition<object, { readonly closed: boolean }, Qiubai> = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: { closed: false },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = resetAttack(update(battle, host, bonus), host, "normal-attack");
                battle = refresh(battle, host);

                return effects.install(battle, host, aura, {
                    source: host,
                    scopes: [ref(self)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: false,
                    resistable: false,
                }).state;
            },
            onTick(battle, host, self) {
                if (self.state.closed || battle.tick < self.startedAtTick + skill.closingTicks) {
                    return battle;
                }

                const active = ref(self);
                battle = skills.setActivationState(battle, active, { closed: true });

                for (const target of select(battle, host.get(battle)!)) {
                    const source = host.get(battle);
                    if (
                        source?.lifecycle !== "ACTIVE" ||
                        active.get(battle)?.lifecycle !== "ACTIVE"
                    ) {
                        return battle;
                    }

                    if (!canReceiveHp(battle, target)) {
                        continue;
                    }

                    battle = damage.deal(
                        battle,
                        damage.createRequest({
                            source: host,
                            target,
                            applyWay: "RANGED",
                            attackHit: null,
                            parameters: {
                                type: "PHYSICAL",
                                attack: {
                                    power: offense.resolveAttack(battle, source),
                                    multiplier: skill.closingScale,
                                },
                            },
                        }),
                    ).state;
                }

                return active.get(battle)?.lifecycle === "ACTIVE"
                    ? update(battle, host, clear)
                    : battle;
            },
            onEnd(battle, host) {
                const restore = compose(clear, setTiles(host.get(battle)!.definition.range.tiles));

                return refresh(
                    resetAttack(update(battle, host, restore), host, "normal-attack"),
                    host,
                );
            },
        },
    };

    return { skill: definition, opening };
}
