import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { all, type Unit } from "../../../../../../core/unit/index.js";
import { entryAura } from "../../../../../common/aura.js";
import { ownerOf } from "../../../../common/summon-owner.js";
import { tokenId } from "../parameters.js";

function linked(
    battle: BattleState,
    source: Unit,
    target: Unit,
): target is Unit & skills.SkillCapability {
    return (
        target.definition.id === tokenId &&
        "typewriterOwner" in target.definition &&
        target.definition.typewriterOwner === ownerOf(battle, ref(source)).reference &&
        skills.hasSkill(target)
    );
}

export function trigger(battle: BattleState, source: Unit) {
    const token = all(battle)
        .filter((unit) => unit.lifecycle === "ACTIVE")
        .find((target): target is Unit & skills.SkillCapability => linked(battle, source, target));

    return token === undefined ? battle : skills.request(battle, ref(token.skill)).state;
}

interface Connection {
    readonly activation: skills.ActivationRef | null;
}

const connection = entryAura<Connection, skills.SkillCapability>(
    "pozemka/remote-mode",
    {
        id: "typewriter/remote-mode",
        group: null,
        initialize: () => ({ activation: null }),
        onEnable(battle, self) {
            const result = skills.activate(battle, ref(self.ref.host.get(battle)!.skill), null);
            battle = result.state;

            if (result.value?.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return ref(self).get(battle)?.lifecycle === "ACTIVE"
                ? effects.setState(battle, ref(self), { activation: result.value })
                : skills.finish(battle, result.value);
        },
        onDisable(battle, self) {
            const { activation } = self.state;

            return activation?.get(battle)?.lifecycle === "ACTIVE"
                ? skills.finish(battle, activation)
                : battle;
        },
    },
    linked,
);

export function synchronize(
    battle: BattleState,
    host: Ref<Unit>,
    activation: skills.ActivationRef,
) {
    if (
        host.get(battle)?.lifecycle !== "ACTIVE" ||
        activation.get(battle)?.lifecycle !== "ACTIVE"
    ) {
        return battle;
    }

    return effects.install(battle, host, connection, {
        source: host,
        scopes: [activation],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: true,
    }).state;
}
