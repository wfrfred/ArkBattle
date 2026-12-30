import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as observers from "../../../../../../core/battle/unit-hook.js";
import { cardForUnit } from "../../../../../../core/battle/deployment/index.js";
import { ref, type Ref } from "../../../../../../core/ref.js";
import { Hooks } from "../../../../../../core/hook.js";
import { TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import { setTiles } from "../../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { compose, entered, removing, update } from "../../../../../../core/unit/index.js";
import { actionAttributes } from "../../../../../common/capabilities.js";
import { activeOwner, summoner } from "../../../../common/summon-owner.js";
import { reinforcementOwner } from "../../owner.js";
import { createRallyPoint, healFreeHooks, type RallyPoint } from "../../rally-point.js";
import { baseToken, allSite } from "../../token.js";
import { blockedTaunt, protectionHooks } from "../../trait.js";
import { injuryHooks } from "../erosion.js";
import { tokenId, type Parameters } from "../parameters.js";
import type { createSupport } from "../support.js";
import { createNormal, createTheft } from "./attack.js";
import { createCopy } from "./copy.js";
import { isFlow, isMain, type Flow, type Imprint, type Main } from "./flow.js";
import { createSplit, expiryHooks } from "./split.js";

function donorHooks(sp: number) {
    if (!sp) {
        return Hooks.empty();
    }

    const id = "muelsyse/donor-sp";

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke(battle, self) {
                if (!isMain(self)) {
                    return { state: battle, value: undefined };
                }

                const host = ref(self);

                return {
                    state: observers.setHook(battle, observers.entered, {
                        id: `${id}/${host.id}`,
                        priority: 0,
                        invoke(battle, target) {
                            const donor = host.get(battle)?.skill.state.donor;
                            if (
                                donor &&
                                cardForUnit(battle, ref(target)) === donor &&
                                skills.hasSkill(target)
                            ) {
                                battle = skills.modify(battle, ref(target), sp, false).state;
                            }

                            return { state: battle, value: undefined };
                        },
                    }),
                    value: undefined,
                };
            },
        })
        .set(removing, {
            id,
            priority: 0,
            invoke: (battle, { unit }) => ({
                state: observers.removeHook(battle, observers.entered, `${id}/${unit.ref.id}`),
                value: undefined,
            }),
        });
}

export function createFlow(
    { flow, erosion }: Parameters,
    support: ReturnType<typeof createSupport>,
): Main["definition"] {
    const theft = createTheft(flow);
    const split = createSplit(flow.split, flow.lifetime, createClone);
    const attack = createNormal(theft, split.count, support.ranged);
    const sharedHooks = healFreeHooks
        .merge(blockedTaunt(flow.taunt))
        .merge(protectionHooks(flow.protection))
        .merge(injuryHooks(erosion))
        .set(entered, {
            id: "muelsyse/join",
            priority: 0,
            invoke(battle, self) {
                if (isFlow(self)) {
                    const host = ref(self);
                    if (self.definition.imprint) {
                        battle = update(battle, host, setTiles(self.definition.imprint.range));
                    }

                    battle = support.enter(
                        battle,
                        host,
                        activeOwner(battle, reinforcementOwner(battle, self)),
                    );
                }

                return { state: battle, value: undefined };
            },
        });

    function combat(interval: number) {
        return {
            range: { tiles: flow.range, borrowedTiles: flow.range },
            shifter: { baseForceLevel: { default: 0, min: null, max: null } },
            action: {
                ...actionAttributes(flow.attributes.attackSpeed, interval),
                engagementAttack: attack.id,
                definitions: [attack],
            },
        };
    }

    function createClone(copy: Imprint): Flow["definition"] {
        const attributes = {
            ...flow.attributes,
            maxHp: copy.maxHp,
            attack: copy.attack,
            defense: copy.defense,
            resistance: copy.resistance,
            blockCapacity: copy.block,
            baseAttackTime: copy.interval / TICKS_PER_SECOND,
        };

        return {
            ...baseToken(
                tokenId,
                {
                    position: flow.position,
                    attributes,
                    range: flow.range,
                },
                allSite,
                "DERIVED",
            ),
            ...combat(attributes.baseAttackTime),
            flowKind: "CLONE",
            imprint: copy,
            hooks: sharedHooks.merge(expiryHooks(flow.lifetime)),
        };
    }

    const stopped = { id: "muelsyse/point", group: null, value: { allows: () => false } };

    function onPoint(battle: BattleState, host: Ref<RallyPoint>) {
        const unit = host.get(battle);
        if (!unit || !isMain(unit)) {
            return battle;
        }

        const main = ref(unit);
        battle = update(battle, main, skills.setRestriction("recoveryRestrictions", stopped));

        if (unit.skill.activation) {
            battle = skills.cancel(battle, ref(unit.skill.activation), "MODE_CHANGED");
        }

        battle = support.leave(battle, main);

        const balance = main.get(battle)?.skill.sp?.value ?? 0;

        return balance > 0 ? skills.modify(battle, main, -balance, true).state : battle;
    }

    function onRevive(battle: BattleState, host: Ref<RallyPoint>) {
        const unit = host.get(battle);
        if (!unit || !isMain(unit)) {
            return battle;
        }

        const main = ref(unit);
        battle = update(
            battle,
            main,
            compose(
                skills.removeRestriction("recoveryRestrictions", stopped.id),
                setTiles(unit.skill.state.copy?.range ?? flow.range),
            ),
        );

        return support.enter(battle, main, summoner(battle, unit));
    }

    const rally = createRallyPoint(flow.refresh, 0, onPoint, onRevive);
    const base = baseToken(tokenId, flow, allSite, "RALLY");

    return {
        ...base,
        ...combat(flow.attributes.baseAttackTime),
        flowKind: "MAIN",
        rallyPoint: true,
        imprint: null,
        refresh: split.refresh,
        deployable: { ...base.deployable, retreat: rally.retreat },
        skill: { definition: createCopy(flow, theft.clear) },
        hooks: sharedHooks.merge(rally.hooks).merge(donorHooks(flow.donorSp)),
    };
}
