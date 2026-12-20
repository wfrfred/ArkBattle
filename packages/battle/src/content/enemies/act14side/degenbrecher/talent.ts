import type { State as BattleState } from "../../../../core/battle/index.js";
import { sourceFormula } from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import * as effects from "../../../../core/effect/index.js";
import { resistance } from "../../../../core/effects/abnormal/index.js";
import { invincible } from "../../../../core/effects/protection/index.js";
import { invisible } from "../../../../core/effects/visibility.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { setCooldown } from "../../../../core/unit/capability/action/index.js";
import {
    blockable,
    type Blockable,
    type Hook,
} from "../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { compose, entered, ref, setHook, update, type Unit } from "../../../../core/unit/index.js";
import { createInvisibility } from "../../mechanics/invisibility.js";
import { installPhase, rebirth, type Host } from "../../mechanics/rebirth.js";
import { isReborn, secondPhase } from "./clear-sp.js";
import type { Parameters } from "./parameters.js";

const mark = "blizzard_s[mark]";
const retained = [mark, "blizzard_s[enemy]", "blkswb_c[log_killed]"];
const bonusId = "degenbrecher/blizzard";

function blizzard(bonus: number): effects.Definition<PeriodicTimer, Unit & offense.Offense> {
    const contribution = {
        id: bonusId,
        group: null,
        value: [modifier({ multiplier: bonus })],
    };

    function refresh(
        battle: BattleState,
        self: effects.Effect<PeriodicTimer, Unit & offense.Offense>,
    ) {
        const host = self.ref.host;
        const active = effects
            .forHost(battle, host)
            .some((effect) => effect.definition.id === mark && effect.lifecycle === "ACTIVE");
        const boosted = host
            .get(battle)!
            .offense.attack.contributions.some((entry) => entry.id === bonusId);

        return active === boosted
            ? battle
            : update(
                  battle,
                  host,
                  active
                      ? offense.setAttackContribution(contribution)
                      : offense.removeAttackContribution(bonusId),
              );
    }

    return {
        id: bonusId,
        group: null,
        initialize: () => periodic(secondsToTicks(0.3)),
        onEnable: refresh,
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = effects.setState(battle, ref(self), timer);

            return triggered ? refresh(battle, self) : battle;
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, offense.removeAttackContribution(bonusId)),
    };
}

function passive(host: Ref<Unit>) {
    return {
        source: host,
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: true,
    } as const;
}

const cloak = { ...invisible };
const { reveal } = createInvisibility(secondsToTicks(3), cloak);
const change: Hook<Unit & Blockable> = {
    id: "degenbrecher/invisibility",
    priority: 0,
    invoke: (battle, { host }) => ({ state: reveal(battle, host), value: undefined }),
};

function returnToBattle(battle: BattleState, host: Ref<Host>, parameters: Parameters) {
    const { second, invincibleTicks } = parameters;
    battle = installPhase(battle, host, invincible, invincibleTicks).state;
    const owner = host.get(battle);
    if (owner?.lifecycle !== "ACTIVE" || !offense.hasOffense(owner)) {
        return battle;
    }

    for (const { id, initialTicks } of [second.blink, second.circle]) {
        battle = setCooldown(battle, ref(owner.action.actions.get(id)!), {
            periodTicks: initialTicks,
            readyAtTick: battle.tick + initialTicks,
        });
    }

    battle = update(
        battle,
        host,
        compose(setHook(blockable.acquired, change), setHook(blockable.released, change)),
    );
    battle = effects.install(battle, host, secondPhase(parameters), passive(host)).state;
    battle = effects.install(battle, ref(owner), blizzard(second.attackBonus), passive(host)).state;

    return host.get(battle)?.blockable.relation === null
        ? effects.install(battle, host, cloak, passive(host)).state
        : battle;
}

export function talents(parameters: Parameters) {
    const resist = resistance(0.5);
    const storm = blizzard(parameters.first.attackBonus);

    return Hooks.empty()
        .set(entered, {
            id: "degenbrecher/innate",
            priority: 0,
            invoke(battle, self) {
                const host = ref(self);
                battle = effects.install(battle, host, resist, passive(host)).state;

                if (offense.hasOffense(self)) {
                    battle = effects.install(battle, ref(self), storm, passive(host)).state;
                }

                return { state: battle, value: undefined };
            },
        })
        .set(sourceFormula, {
            id: "degenbrecher/penetration",
            priority: 0,
            invoke(battle, { source, request }, value) {
                const self = source?.get(battle);
                const target: Ref<Unit> = request.target;
                if (
                    value.type !== "PHYSICAL" ||
                    !self ||
                    !blockable.hasBlockable(self) ||
                    self.blockable.relation?.blocker !== target
                ) {
                    return { state: battle, value };
                }

                const mode = isReborn(battle, ref(self)) ? parameters.second : parameters.first;
                const { penetration } = value;

                return {
                    state: battle,
                    value: {
                        ...value,
                        penetration: {
                            ...penetration,
                            proportional: penetration.proportional + mode.penetration,
                        },
                    },
                };
            },
        })
        .merge(
            rebirth({
                ticks: parameters.rebirthTicks,
                ratio: 1,
                rechargeRatio: 0.5,
                retain: (effect) => retained.includes(effect.definition.id),
                onStart: (battle, host) =>
                    effects.removeMatching(
                        battle,
                        host,
                        (effect) => effect.definition === storm,
                        "MODE_CHANGED",
                    ),
                onReturn: (battle, host) => returnToBattle(battle, host, parameters),
            }),
        );
}
