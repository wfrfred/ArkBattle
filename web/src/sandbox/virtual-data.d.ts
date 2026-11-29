declare module "virtual:sandbox-data" {
    import type { Parameters as MelanthaParameters } from "arkbattle/content/operators/guard/dreadnought/melantha/parameters.js";
    import type { Parameters as MudrockParameters } from "arkbattle/content/operators/defender/juggernaut/mudrock/parameters.js";
    import type { Parameters as GravelParameters } from "arkbattle/content/operators/specialist/executor/gravel/parameters.js";
    import type { Parameters as RobertaParameters } from "arkbattle/content/operators/supporter/artificer/roberta/parameters.js";
    import type { Parameters as PodencoParameters } from "arkbattle/content/operators/supporter/decel-binder/podenco/parameters.js";
    import type { Parameters as CloudtrailParameters } from "arkbattle/content/operators/specialist/skyranger/cloudtrail/parameters.js";
    import type { Parameters as UtageParameters } from "arkbattle/content/operators/guard/soloblade/utage/parameters.js";
    import type { Parameters as EthanParameters } from "arkbattle/content/operators/specialist/ambusher/ethan/parameters.js";
    import type { Parameters as BubbleParameters } from "arkbattle/content/operators/defender/protector/bubble/parameters.js";
    import type { Parameters as CuoraParameters } from "arkbattle/content/operators/defender/protector/cuora/parameters.js";
    import type { Parameters as EyjafjallaParameters } from "arkbattle/content/operators/caster/core-caster/eyjafjalla/parameters.js";
    import type { Parameters as IndigoParameters } from "arkbattle/content/operators/caster/mystic-caster/indigo/parameters.js";
    import type { Parameters as FrostleafParameters } from "arkbattle/content/operators/guard/lord/frostleaf/parameters.js";
    import type { Parameters as EarthspiritParameters } from "arkbattle/content/operators/supporter/decel-binder/earthspirit/parameters.js";
    import type { Parameters as ClickParameters } from "arkbattle/content/operators/caster/mech-accord-caster/click/parameters.js";
    import type { Parameters as ChestnutParameters } from "arkbattle/content/operators/medic/wandering-medic/chestnut/parameters.js";
    import type { Parameters as JackieParameters } from "arkbattle/content/operators/guard/fighter/jackie/parameters.js";
    import type { Parameters as EstelleParameters } from "arkbattle/content/operators/guard/centurion/estelle/parameters.js";
    import type { Parameters as MousseParameters } from "arkbattle/content/operators/guard/arts-fighter/mousse/parameters.js";
    import type { Parameters as MatterhornParameters } from "arkbattle/content/operators/defender/protector/matterhorn/parameters.js";
    import type { Parameters as HoundParameters } from "arkbattle/content/enemies/hound/parameters.js";
    import type { Parameters as CrossbowmanParameters } from "arkbattle/content/enemies/crossbowman/parameters.js";

    export const sandboxOperators: {
        readonly melantha: MelanthaParameters;
        readonly mudrock: MudrockParameters;
        readonly gravel: GravelParameters;
        readonly roberta: RobertaParameters;
        readonly podenco: PodencoParameters;
        readonly cloudtrail: CloudtrailParameters;
        readonly utage: UtageParameters;
        readonly ethan: EthanParameters;
        readonly bubble: BubbleParameters;
        readonly cuora: CuoraParameters;
        readonly eyjafjalla: EyjafjallaParameters;
        readonly indigo: IndigoParameters;
        readonly frostleaf: FrostleafParameters;
        readonly earthspirit: EarthspiritParameters;
        readonly click: ClickParameters;
        readonly chestnut: ChestnutParameters;
        readonly jackie: JackieParameters;
        readonly estelle: EstelleParameters;
        readonly mousse: MousseParameters;
        readonly matterhorn: MatterhornParameters;
    };

    export const sandboxEnemies: {
        readonly hound: HoundParameters;
        readonly crossbowman: CrossbowmanParameters;
    };

    export const sandboxSkillSlots: Readonly<Record<string, {
        readonly skillId: string;
        readonly slot: number;
    }>>;
}
