import type { State as BattleState } from "../../../../../core/battle/index.js";
import { sourceOutput } from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasProfession, side } from "../../../../../core/unit/capability/classification/index.js";
import * as elemental from "../../../../../core/unit/capability/elemental/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    entered,
    optional,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

type Recipient = Unit & vitality.Vitality;

function operator(unit: Unit): unit is Recipient {
    return (
        side("ALLY")(unit) &&
        hasProfession(unit) &&
        unit.definition.profession.base !== "TOKEN" &&
        unit.definition.profession.base !== "TRAP" &&
        isPresent(unit) &&
        vitality.living(unit)
    );
}

function recipients(count: number, share: boolean) {
    return (battle: BattleState, source: Unit) => {
        const allies = all(battle).filter(operator);
        if (allies.take(count).reduce((n) => n + 1, 0) < count) {
            return [];
        }

        return share ? allies : [source];
    };
}

function recovery(talent: NonNullable<Parameters["recovery"]>, share: boolean) {
    const child: effects.Definition<PeriodicTimer, Recipient> = {
        id: "yu/recovery",
        group: null,
        initialize: () => periodic(talent.intervalTicks, 0),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("recoveryRatio", {
                    id: `@effect/${self.id}/hp`,
                    group: null,
                    value: [modifier({ addition: talent.hp })],
                }),
            ),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = effects.setState(battle, ref(self), timer);

            if (!triggered) {
                return battle;
            }

            const target = self.ref.host.get(battle)!;
            if (!elemental.hasElemental(target)) {
                return battle;
            }

            const hp = vitality.resolveMaxHp(target.definition.vitality, target.vitality);

            return update(
                battle,
                ref(target),
                elemental.setContribution("recoverySpeed", {
                    id: `@effect/${self.id}/ep`,
                    group: null,
                    value: [modifier({ addition: hp * talent.ep })],
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    vitality.removeContribution("recoveryRatio", `@effect/${self.id}/hp`),
                    optional(
                        elemental.hasElemental,
                        elemental.removeContribution("recoverySpeed", `@effect/${self.id}/ep`),
                    ),
                ),
            ),
    };

    return contactAura(
        "yu/recovery-aura",
        child,
        recipients(talent.count, share),
        (_battle, _source, target): target is Recipient => operator(target),
    );
}

function amplification(talent: NonNullable<Parameters["personal"]>, share: boolean) {
    const child: effects.Definition<object, Unit> = {
        id: "yu/burn-amplification",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(sourceOutput, {
                    id: `@effect/${self.id}/arts`,
                    priority: 0,
                    invoke(battle, { request, basis }, amount) {
                        const target = request.target.get(battle);
                        const amplify =
                            basis.type === "ARTS" &&
                            request.nature !== "LOSS" &&
                            target !== undefined &&
                            elemental.hasElemental(target) &&
                            elemental.getRecovery(target)?.type === "BURN";

                        return { state: battle, value: amplify ? amount * talent.scale : amount };
                    },
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(sourceOutput, `@effect/${self.id}/arts`)),
    };

    return contactAura(
        "yu/amplification-aura",
        child,
        recipients(talent.count, share),
        (_battle, _source, target): target is Unit => operator(target),
    );
}

export function benefits(
    talent: Parameters["recovery"],
    bonus: Parameters["personal"],
    share: boolean,
) {
    if (talent === null) {
        return [];
    }

    const regen = recovery(talent, share);

    return bonus === null ? [regen] : [regen, amplification(bonus, share)];
}

export function personalBenefits(auras: ReturnType<typeof benefits>) {
    let hooks = Hooks.empty();

    for (const aura of auras) {
        hooks = hooks.set(entered, {
            id: aura.id,
            priority: 0,
            invoke(battle, self) {
                const host = ref(self);

                return {
                    state: effects.install(battle, host, aura, {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        durable: true,
                        resistable: false,
                    }).state,
                    value: undefined,
                };
            },
        });
    }

    return hooks;
}
