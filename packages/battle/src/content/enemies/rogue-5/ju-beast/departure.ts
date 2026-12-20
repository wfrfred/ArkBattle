import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { install, type Definition } from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import {
    hasProfession,
    profession,
    side,
} from "../../../../core/unit/capability/classification/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, remove, removing, type Unit } from "../../../../core/unit/index.js";

const excluded = profession(["TOKEN", "TRAP"], false);

const defeat: Definition<object, Unit & Vitality> = {
    id: "ju-beast/kill-enemy",
    group: null,
    initialize: () => ({}),
    onEnd(battle, self, reason) {
        const target = self.ref.host.get(battle);
        if (
            reason !== "EXPIRED" ||
            target === undefined ||
            !living(target) ||
            !side("ENEMY")(target) ||
            excluded(target) ||
            target.definition.id === "enemy_2123_dyjsww"
        ) {
            return battle;
        }

        return remove(battle, self.ref.host, { reason: "DEATH", killer: null });
    },
};

function blast(power: number): Definition<object, Unit & Vitality> {
    return {
        id: "ju-beast/damage-ally",
        group: null,
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            const target = self.ref.host.get(battle);
            if (
                reason !== "EXPIRED" ||
                target === undefined ||
                !living(target) ||
                !side("ALLY")(target) ||
                !hasProfession(target) ||
                target.definition.profession.base === "TRAP"
            ) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: null,
                    target: self.ref.host,
                    attackHit: null,
                    applyWay: "NONE",
                    parameters: { type: "PHYSICAL", attack: { power } },
                }),
            ).state;
        },
    };
}

export function outOfControl(scale: number) {
    return Hooks.empty().set(removing, {
        id: "ju-beast/out-of-control",
        priority: 0,
        invoke(battle, { unit }) {
            if (!hasOffense(unit)) {
                return { state: battle, value: undefined };
            }

            const targets = all(battle).filter(living);
            const hit = blast(resolveAttack(battle, unit) * scale);
            const initial = {
                source: null,
                scopes: [],
                expiration: { type: "DEADLINE", tick: battle.tick + secondsToTicks(0.75) },
                enabled: true,
                resistable: false,
                durable: false,
            } as const;

            for (const enemy of targets.filter(side("ENEMY"))) {
                battle = install(battle, ref(enemy), defeat, initial).state;
            }
            for (const ally of targets.filter(side("ALLY"))) {
                battle = install(battle, ref(ally), hit, initial).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
