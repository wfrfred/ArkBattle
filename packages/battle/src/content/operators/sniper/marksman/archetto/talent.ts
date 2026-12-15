import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as timer from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { damageBlockOnce } from "../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { profession, side } from "../../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, entered, type Unit } from "../../../../../core/unit/index.js";
import { entryAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

type Recipient = Unit & skills.SkillCapability;

type Tactics = NonNullable<Parameters["tactics"]>;

const sniper = profession(["SNIPER"], false);
const plusId = "archetto/landen-plus";

function eligible(unit: Unit) {
    return (
        living(unit) &&
        isPresent(unit) &&
        side("ALLY")(unit) &&
        sniper(unit) &&
        targeting.inCategories(["DEFAULT"])(unit) &&
        targeting.inLayers(["GROUND", "AIR"])(unit)
    );
}

function hasPartner(battle: BattleState, host: Ref<Unit>) {
    return all(battle).some((unit) => ref(unit) !== host && eligible(unit));
}

function plus({
    interval,
    amount,
}: NonNullable<Tactics["plus"]>): effects.Definition<timer.PeriodicTimer, Recipient> {
    const initial = timer.periodic(secondsToTicks(interval));

    return {
        id: plusId,
        group: null,
        initialize: () => initial,
        onTick(battle, self) {
            const host = self.ref.host;
            if (!hasPartner(battle, host)) {
                return self.state === initial
                    ? battle
                    : effects.setState(battle, ref(self), initial);
            }

            const next = timer.advance(self.state, effects.resolveRate(battle, self));
            battle = effects.setState(battle, ref(self), next.timer);

            return next.triggered ? skills.modify(battle, host, amount, false).state : battle;
        },
    };
}

function aura({ interval, amount }: Tactics) {
    const id = "archetto/landen-tactics";
    const child = {
        id,
        group: { id, type: "DEFAULT", priority: 1000 - interval },
        initialize: () => timer.periodic(secondsToTicks(interval)),
        onTick(battle, self) {
            const host = self.ref.host;
            const next = timer.advance(self.state, effects.resolveRate(battle, self));
            battle = effects.setState(battle, ref(self), next.timer);

            if (!next.triggered) {
                return battle;
            }

            // The normal clock keeps its phase even when the personal bonus takes precedence.
            const faster = effects
                .forHost(battle, host)
                .some((effect) => effect.definition.id === plusId && effect.lifecycle === "ACTIVE");

            return faster && hasPartner(battle, host)
                ? battle
                : skills.modify(battle, host, amount, false).state;
        },
    } satisfies effects.Definition<timer.PeriodicTimer, Recipient>;

    return entryAura(
        "archetto/landen-aura",
        child,
        (_battle, _source, unit): unit is Recipient =>
            eligible(unit) &&
            skills.hasSkill(unit) &&
            unit.skill.definition.sp?.recovery.type === "ACTION",
    );
}

function permanent(source: Ref<Unit>): effects.Initial {
    return {
        source,
        scopes: [],
        enabled: true,
        durable: false,
        resistable: false,
        expiration: { type: "INFINITE" },
    };
}

export function tactics(talent: Parameters["tactics"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const global = aura(talent);
    const personal = talent.plus === null ? null : plus(talent.plus);

    return Hooks.empty().set(entered, {
        id: global.id,
        priority: 0,
        invoke(battle, unit) {
            const host = ref(unit);
            battle = effects.install(battle, host, global, permanent(host)).state;
            const current = host.get(battle);
            if (personal !== null && current?.lifecycle === "ACTIVE" && skills.hasSkill(current)) {
                battle = effects.install(battle, ref(current), personal, permanent(host)).state;
            }

            return { state: battle, value: undefined };
        },
    });
}

export function ironString(talent: Parameters["shield"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const block = damageBlockOnce();
    const id = "archetto/iron-string";
    const shield: effects.Definition<object, Recipient & Vitality> = {
        ...block,
        id,
        group: { id, type: "DEFAULT", priority: 0 },
        onEnd(battle, self, reason) {
            battle = block.onEnd!(battle, self, reason);

            return skills.modify(battle, self.ref.host, talent.recovery, false).state;
        },
    };

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, unit) {
            if (!living(unit) || !skills.hasSkill(unit)) {
                return { state: battle, value: undefined };
            }

            const host = ref(unit);
            battle = effects.install(battle, host, shield, permanent(host)).state;

            if (talent.deployment > 0) {
                battle = skills.modify(battle, host, talent.deployment, false).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
