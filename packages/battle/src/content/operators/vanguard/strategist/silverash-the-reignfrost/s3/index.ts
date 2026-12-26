import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import { sort } from "../../../../../../core/battle/deployment/deck/index.js";
import { cardForUnit, dp } from "../../../../../../core/battle/deployment/index.js";
import * as observers from "../../../../../../core/battle/unit-hook.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { resolve } from "../../../../../../core/common/contribution.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import {
    hasProfession,
    side,
} from "../../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import { isPresent } from "../../../../../../core/unit/capability/presence/index.js";
import { resolveRange, setTiles } from "../../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { living } from "../../../../../../core/unit/capability/vitality/index.js";
import { ref, update, type Unit } from "../../../../../../core/unit/index.js";
import { resetAttack } from "../../../../../common/actions/attack.js";
import * as startup from "../../../../../common/actions/startup.js";
import { recoverDp } from "../../../dp.js";
import { changePrice, listed, preferred } from "../deck.js";
import type { Parameters } from "../parameters.js";
import { findEye, type Eye } from "../summons/eye.js";
import type { SilverAsh } from "../unit.js";
import { combat, eyeMark, reveal, markId, type Origin } from "./combat.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

interface Window {
    readonly canExchange: boolean;
    readonly granted: boolean;
    readonly mark: Ref<effects.Effect> | null;
}

function hasCostOverride(card: cards.Card) {
    return resolve(card.dp.contributions).some(({ cost }) => cost !== null);
}

function exchange(battle: BattleState, eye: Ref<Eye>) {
    const { deployment } = eye.get(battle)!;
    if (cards.all(battle, deployment).some(hasCostOverride)) {
        return battle;
    }

    const [low, ...others] = listed(battle, deployment).toArray();
    others.reverse();
    const high = others.find(preferred) ?? others[0];
    if (!low || !high) {
        return battle;
    }

    const state = eye.get(battle)!.state;
    battle = cards.setState(battle, eye, { ...state, exchanges: state.exchanges + 1 });
    battle = changePrice(battle, eye, cards.ref(low), { cost: cards.dp.resolveBaseCost(high) });
    battle = changePrice(battle, eye, cards.ref(high), { cost: cards.dp.resolveBaseCost(low) });

    return sort(battle, deployment);
}

function eligible(battle: BattleState, host: Ref<Unit>, unit: Unit): unit is Origin {
    return (
        ref(unit) !== host &&
        living(unit) &&
        isPresent(unit) &&
        side("ALLY")(unit) &&
        hasOccupancy(unit) &&
        hasProfession(unit) &&
        unit.definition.profession.base !== "TOKEN" &&
        unit.definition.profession.base !== "TRAP" &&
        !effects
            .forHost(battle, ref(unit))
            .some((effect) => effect.definition.id === markId && effect.lifecycle !== "ENDING")
    );
}

function listenerId(active: skills.Activation) {
    return `${markId}/${active.ref.host.id}/${active.startedAtTick}`;
}

function enableEye(
    battle: BattleState,
    host: Ref<SilverAsh>,
    self: skills.Activation<Window>,
    eye: Ref<Eye>,
    skill: Skill,
) {
    const active = skills.ref(self);
    const mark = eyeMark(skill, host);

    function assign(battle: BattleState, target: Origin, manual: boolean) {
        const installed = effects.install(battle, ref(target), mark, {
            source: host,
            scopes: [active],
            expiration: { type: "INFINITE" },
            resistable: false,
            durable: false,
            enabled: true,
        });
        battle = installed.state;

        if (installed.value === null) {
            return battle;
        }
        if (manual) {
            battle = cards.draw(battle, eye, 0);
        }

        const current = active.get(battle);
        if (current?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const previous = current.state.mark;
        battle = skills.setActivationState(battle, active, {
            ...current.state,
            granted: current.state.granted || !manual,
            mark: installed.value,
        });

        return previous?.get(battle)?.lifecycle === "ACTIVE"
            ? effects.remove(battle, previous, "MOVED")
            : battle;
    }

    battle = cards.setDeploymentContribution(battle, eye, markId, 0, {
        canDeploy(battle, request) {
            const card = eye.get(battle)!;
            const target = at(battle.battlefield, request.tilePosition)?.occupant?.get(battle);

            return (
                request.direction === null &&
                active.get(battle)?.lifecycle === "ACTIVE" &&
                cards.supply.hasSupply(card) &&
                cards.supply.isReady(card) &&
                dp.canPay(card.deployment.get(battle)!.dp, cards.dp.resolveCost(battle, card)) &&
                target !== undefined &&
                eligible(battle, host, target)
            );
        },
        deploy: (battle, request) =>
            assign(
                battle,
                at(battle.battlefield, request.tilePosition)!.occupant!.get(battle)!,
                true,
            ),
    });

    return observers.setHook(battle, observers.entered, {
        id: listenerId(self),
        priority: 0,
        invoke(battle, unit) {
            const current = active.get(battle);
            if (
                current?.lifecycle === "ACTIVE" &&
                cardForUnit(battle, ref(unit)) !== null &&
                eligible(battle, host, unit)
            ) {
                const { canExchange, granted, mark } = current.state;
                if (canExchange ? !granted : mark?.get(battle)?.lifecycle !== "ACTIVE") {
                    battle = assign(battle, unit, false);
                }
            }

            return { state: battle, value: undefined };
        },
    });
}

export function createS3(skill: Skill, normal: string) {
    const opening = startup.create("silverash-the-reignfrost/s3-startup", 4);
    const attack = combat(skill);
    const definition: skills.Definition<object, Window, SilverAsh> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize(battle, host) {
                const eye = findEye(battle, host);

                return {
                    state: {
                        canExchange: eye !== undefined && eye.state.exchanges < skill.exchanges,
                        granted: false,
                        mark: null,
                    },
                    duration: { type: "TIME", durationTicks: skill.durationTicks },
                };
            },
            onStart(battle, host, self) {
                const active = skills.ref(self);
                const eye = findEye(battle, host);
                battle = recoverDp(battle, host, skill.initial);

                if (eye && self.state.canExchange) {
                    battle = exchange(battle, cards.ref(eye));
                }

                battle = update(battle, host, setTiles(skill.range));
                battle = resetAttack(battle, host, attack);

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }
                if (eye) {
                    battle = enableEye(battle, host, self, cards.ref(eye), skill);
                }

                const source = host.get(battle)!;

                return reveal(battle, host, source, resolveRange(source), active);
            },
            onTick(battle, host, self) {
                const age = battle.tick - self.startedAtTick;

                if (age > 0 && age % skill.intervalTicks === 0) {
                    battle = recoverDp(battle, host, skill.dp);
                }
                if (age === 0 || age % 15 !== 0) {
                    return battle;
                }

                const source = host.get(battle)!;

                return reveal(battle, host, source, resolveRange(source), skills.ref(self));
            },
            onEnd(battle, host, self, _skill, end) {
                // TIME ends before the final onTick.
                if (
                    end.type === "FINISHED" &&
                    self.duration.type === "TIME" &&
                    battle.tick === self.duration.endsAtTick &&
                    (battle.tick - self.startedAtTick) % skill.intervalTicks === 0
                ) {
                    battle = recoverDp(battle, host, skill.dp);
                }

                battle = observers.removeHook(battle, observers.entered, listenerId(self));
                const eye = findEye(battle, host);
                if (eye) {
                    battle = cards.removeDeploymentContribution(battle, cards.ref(eye), markId);
                }

                battle = update(battle, host, setTiles(host.get(battle)!.definition.range.tiles));

                return resetAttack(battle, host, normal);
            },
        },
    };

    return { skill: definition, actions: [opening, attack], combat: attack };
}
