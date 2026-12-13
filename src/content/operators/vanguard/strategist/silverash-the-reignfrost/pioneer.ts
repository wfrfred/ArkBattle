import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { frozenImmunity } from "../../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    groupTag,
    hasProfession,
    side,
} from "../../../../../core/unit/capability/classification/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { entered, compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { entryAura, type EntryAuraDefinition } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

type Recipient = Unit & vitality.Vitality;

function aura(defense: number, recovery: number) {
    const bonus: effects.Definition<object, Recipient> = {
        id: "silverash-the-reignfrost/snow",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/snow`;

            return update(
                battle,
                self.ref.host,
                compose(
                    vitality.setContribution("defense", {
                        id,
                        group: null,
                        value: [modifier({ addition: defense })],
                    }),
                    vitality.setContribution("recoveryRatio", {
                        id,
                        group: null,
                        value: [modifier({ addition: recovery })],
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/snow`;

            return update(
                battle,
                self.ref.host,
                compose(
                    vitality.removeContribution("defense", id),
                    vitality.removeContribution("recoveryRatio", id),
                ),
            );
        },
    };

    return entryAura(
        "silverash-the-reignfrost/pioneer",
        { ...effects.composeEffect(bonus, [frozenImmunity]), group: null },
        (_battle, _source, target): target is Recipient =>
            vitality.living(target) &&
            side("ALLY")(target) &&
            hasProfession(target) &&
            target.definition.profession.base !== "TOKEN" &&
            target.definition.profession.base !== "TRAP" &&
            groupTag("kjerag")(target),
    );
}

export function hooks(talent: Parameters["pioneer"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const { defense, recovery, delayTicks } = talent;
    const doubled = aura(2 * defense, 2 * recovery);
    const first: EntryAuraDefinition = {
        ...aura(defense, recovery),
        onEnd(battle, self, reason) {
            const host = self.ref.host;

            return reason === "EXPIRED" && host.get(battle)?.lifecycle === "ACTIVE"
                ? effects.install(battle, host, doubled, {
                      source: host,
                      scopes: [],
                      enabled: true,
                      resistable: false,
                      durable: false,
                      expiration: { type: "INFINITE" },
                  }).state
                : battle;
        },
    };

    return Hooks.empty().set(entered, {
        id: first.id,
        priority: 0,
        invoke: (battle, self) => ({
            state: effects.install(battle, ref(self), first, {
                source: ref(self),
                scopes: [],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: effects.duration(delayTicks),
            }).state,
            value: undefined,
        }),
    });
}
