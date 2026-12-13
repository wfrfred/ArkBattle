import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { inCategories, inLayers } from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    groupTag,
    profession,
    side,
} from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { activationStarted } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { entryAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

const student = groupTag("student");
const ally = side("ALLY");
const operator = profession(
    ["VANGUARD", "GUARD", "DEFENDER", "SNIPER", "CASTER", "MEDIC", "SUPPORTER", "SPECIALIST"],
    false,
);

type Recipient = Unit & offense.Offense & vitality.Vitality;

export function createHooks(tide: Parameters["tide"]) {
    if (tide === null) {
        return Hooks.empty();
    }

    const child = {
        id: "zima-the-raging-tide/tide-bonus",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;
            const scale = student(host.get(battle)!) ? tide.studentScale : 1;
            const id = `@effect/${self.id}/tide`;

            return update(
                battle,
                host,
                compose(
                    offense.setAttackContribution({
                        id,
                        group: null,
                        value: [modifier({ multiplier: tide.attack * scale })],
                    }),
                    vitality.setContribution("defense", {
                        id,
                        group: null,
                        value: [modifier({ multiplier: tide.defense * scale })],
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/tide`;

            return update(
                battle,
                self.ref.host,
                compose(
                    offense.removeAttackContribution(id),
                    vitality.removeContribution("defense", id),
                ),
            );
        },
    } satisfies Definition<object, Recipient>;
    const aura = entryAura(
        "zima-the-raging-tide/tide",
        child,
        (battle, source, target): target is Recipient =>
            ally(target) &&
            operator(target) &&
            vitality.living(target) &&
            offense.hasOffense(target) &&
            isPresent(target) &&
            inCategories(["DEFAULT"])(target) &&
            inLayers(["GROUND", "AIR"])(target) &&
            allowsRestrictions(battle, source)(target),
    );

    return Hooks.empty().set(activationStarted, {
        id: "zima-the-raging-tide/tide",
        priority: 0,
        invoke: (battle, { host, event }) => ({
            state: install(battle, host, aura, {
                source: host,
                scopes: [event.ref],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state,
            value: undefined,
        }),
    });
}

export function furyDamage(host: Ref<Unit>, executionId: number, scale: number) {
    return (battle: BattleState, request: damage.Request) => {
        const id = `zima-the-raging-tide/fury/${executionId}`;
        battle = update(
            battle,
            host,
            setHook(damage.sourceOutput, {
                id,
                priority: 0,
                accepts: (_battle, context) =>
                    context.request === request && context.basis.type === "PHYSICAL",
                invoke: (battle, _context, amount) => ({ state: battle, value: amount * scale }),
            }),
        );
        const output = damage.output(damage.formula(battle, request, host));
        const state =
            host.get(output.state) === undefined
                ? output.state
                : update(output.state, host, removeHook(damage.sourceOutput, id));

        return damage.apply({ ...output, state }).state;
    };
}
