// Contract: [content](../../../../../docs/architecture/content.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../helpers/tables.js";
import { initialize, initialCard } from "../../../dist/core/battle/index.js";
import * as cards from "../../../dist/core/battle/deployment/deck/card/index.js";
import { create as createMap } from "../../../dist/core/battlefield/map/map.js";
import { create as createTile } from "../../../dist/core/battlefield/map/tile.js";
import { Tiles } from "../../../dist/core/battlefield/map/tiles.js";
import { normal } from "../../../dist/content/terrain/definition.js";
import * as estelle from "../../../dist/content/operators/guard/centurion/estelle/parameters.js";
import * as estelleUnit from "../../../dist/content/operators/guard/centurion/estelle/unit.js";
import * as mousse from "../../../dist/content/operators/guard/arts-fighter/mousse/parameters.js";
import * as mousseUnit from "../../../dist/content/operators/guard/arts-fighter/mousse/unit.js";
import * as matterhorn from "../../../dist/content/operators/defender/protector/matterhorn/parameters.js";
import * as matterhornUnit from "../../../dist/content/operators/defender/protector/matterhorn/unit.js";
import * as indigo from "../../../dist/content/operators/caster/mystic-caster/indigo/parameters.js";
import * as indigoUnit from "../../../dist/content/operators/caster/mystic-caster/indigo/unit.js";
import * as click from "../../../dist/content/operators/caster/mech-accord-caster/click/parameters.js";
import * as clickUnit from "../../../dist/content/operators/caster/mech-accord-caster/click/unit.js";
import * as jackie from "../../../dist/content/operators/guard/fighter/jackie/parameters.js";
import * as jackieUnit from "../../../dist/content/operators/guard/fighter/jackie/unit.js";
import * as frostleaf from "../../../dist/content/operators/guard/lord/frostleaf/parameters.js";
import * as frostleafUnit from "../../../dist/content/operators/guard/lord/frostleaf/unit.js";
import * as chestnut from "../../../dist/content/operators/medic/wandering-medic/chestnut/parameters.js";
import * as chestnutUnit from "../../../dist/content/operators/medic/wandering-medic/chestnut/unit.js";
import * as earthspirit from "../../../dist/content/operators/supporter/decel-binder/earthspirit/parameters.js";
import * as earthspiritUnit from "../../../dist/content/operators/supporter/decel-binder/earthspirit/unit.js";
import * as bubble from "../../../dist/content/operators/defender/protector/bubble/parameters.js";
import * as bubbleUnit from "../../../dist/content/operators/defender/protector/bubble/unit.js";
import * as cuora from "../../../dist/content/operators/defender/protector/cuora/parameters.js";
import * as cuoraUnit from "../../../dist/content/operators/defender/protector/cuora/unit.js";
import * as gravel from "../../../dist/content/operators/specialist/executor/gravel/parameters.js";
import * as gravelUnit from "../../../dist/content/operators/specialist/executor/gravel/unit.js";
import * as cloudtrail from "../../../dist/content/operators/specialist/skyranger/cloudtrail/parameters.js";
import * as cloudtrailUnit from "../../../dist/content/operators/specialist/skyranger/cloudtrail/unit.js";
import * as podenco from "../../../dist/content/operators/supporter/decel-binder/podenco/parameters.js";
import * as podencoUnit from "../../../dist/content/operators/supporter/decel-binder/podenco/unit.js";
import * as utage from "../../../dist/content/operators/guard/soloblade/utage/parameters.js";
import * as utageUnit from "../../../dist/content/operators/guard/soloblade/utage/unit.js";
import * as ethan from "../../../dist/content/operators/specialist/ambusher/ethan/parameters.js";
import * as ethanUnit from "../../../dist/content/operators/specialist/ambusher/ethan/unit.js";
import * as roberta from "../../../dist/content/operators/supporter/artificer/roberta/parameters.js";
import * as robertaUnit from "../../../dist/content/operators/supporter/artificer/roberta/unit.js";
import * as specter from "../../../dist/content/operators/guard/centurion/specter/parameters.js";
import * as specterUnit from "../../../dist/content/operators/guard/centurion/specter/unit.js";
import * as wildMane from "../../../dist/content/operators/vanguard/charger/wild-mane/parameters.js";
import * as wildManeUnit from "../../../dist/content/operators/vanguard/charger/wild-mane/unit.js";
import * as greythroat from "../../../dist/content/operators/sniper/marksman/greythroat/parameters.js";
import * as greythroatUnit from "../../../dist/content/operators/sniper/marksman/greythroat/unit.js";
import * as varkis from "../../../dist/content/operators/guard/centurion/varkis/parameters.js";
import * as varkisUnit from "../../../dist/content/operators/guard/centurion/varkis/unit.js";
import * as quercus from "../../../dist/content/operators/supporter/abjurer/quercus/parameters.js";
import * as quercusUnit from "../../../dist/content/operators/supporter/abjurer/quercus/unit.js";
import * as bison from "../../../dist/content/operators/defender/protector/bison/parameters.js";
import * as bisonUnit from "../../../dist/content/operators/defender/protector/bison/unit.js";
import * as lappland from "../../../dist/content/operators/guard/lord/lappland/parameters.js";
import * as lapplandUnit from "../../../dist/content/operators/guard/lord/lappland/unit.js";
import * as leto from "../../../dist/content/operators/guard/lord/leto/parameters.js";
import * as letoUnit from "../../../dist/content/operators/guard/lord/leto/unit.js";
import * as meteorite from "../../../dist/content/operators/sniper/artilleryman/meteorite/parameters.js";
import * as meteoriteUnit from "../../../dist/content/operators/sniper/artilleryman/meteorite/unit.js";
import * as eyjafjalla from "../../../dist/content/operators/caster/core-caster/eyjafjalla/parameters.js";
import * as eyjafjallaUnit from "../../../dist/content/operators/caster/core-caster/eyjafjalla/unit.js";
import * as mudrock from "../../../dist/content/operators/defender/juggernaut/mudrock/parameters.js";
import * as mudrockUnit from "../../../dist/content/operators/defender/juggernaut/mudrock/unit.js";
import * as caleido from "../../../dist/content/operators/defender/primal-protector/caleido/parameters.js";
import * as caleidoUnit from "../../../dist/content/operators/defender/primal-protector/caleido/unit.js";
import * as branch from "../../../dist/content/operators/defender/juggernaut/branch/parameters.js";
import * as branchUnit from "../../../dist/content/operators/defender/juggernaut/branch/unit.js";
import * as melantha from "../../../dist/content/operators/guard/dreadnought/melantha/parameters.js";
import * as melanthaUnit from "../../../dist/content/operators/guard/dreadnought/melantha/unit.js";

import * as bluePoison from "../../../dist/content/operators/sniper/marksman/blue-poison/parameters.js";
import * as bluePoisonUnit from "../../../dist/content/operators/sniper/marksman/blue-poison/unit.js";

import * as istina from "../../../dist/content/operators/supporter/decel-binder/istina/parameters.js";
import * as istinaUnit from "../../../dist/content/operators/supporter/decel-binder/istina/unit.js";

import * as astesia from "../../../dist/content/operators/guard/arts-fighter/astesia/parameters.js";
import * as astesiaUnit from "../../../dist/content/operators/guard/arts-fighter/astesia/unit.js";

import * as sideroca from "../../../dist/content/operators/guard/arts-fighter/sideroca/parameters.js";
import * as siderocaUnit from "../../../dist/content/operators/guard/arts-fighter/sideroca/unit.js";

import * as harold from "../../../dist/content/operators/medic/wandering-medic/harold/parameters.js";
import * as haroldUnit from "../../../dist/content/operators/medic/wandering-medic/harold/unit.js";

import * as andreana from "../../../dist/content/operators/sniper/deadeye/andreana/parameters.js";
import * as andreanaUnit from "../../../dist/content/operators/sniper/deadeye/andreana/unit.js";

import * as aosta from "../../../dist/content/operators/sniper/spreadshooter/aosta/parameters.js";
import * as aostaUnit from "../../../dist/content/operators/sniper/spreadshooter/aosta/unit.js";
import * as roseSalt from "../../../dist/content/operators/medic/multi-target-medic/rose-salt/parameters.js";
import * as roseSaltUnit from "../../../dist/content/operators/medic/multi-target-medic/rose-salt/unit.js";
import * as ripresa from "../../../dist/content/operators/caster/splash-caster/ripresa/parameters.js";
import * as ripresaUnit from "../../../dist/content/operators/caster/splash-caster/ripresa/unit.js";
import * as astgenne from "../../../dist/content/operators/caster/chain-caster/astgenne/parameters.js";
import * as astgenneUnit from "../../../dist/content/operators/caster/chain-caster/astgenne/unit.js";
import * as papyrus from "../../../dist/content/operators/medic/chain-medic/papyrus/parameters.js";
import * as papyrusUnit from "../../../dist/content/operators/medic/chain-medic/papyrus/unit.js";
import * as diamante from "../../../dist/content/operators/caster/primal-caster/diamante/parameters.js";
import * as diamanteUnit from "../../../dist/content/operators/caster/primal-caster/diamante/unit.js";
import * as missChristine from "../../../dist/content/operators/caster/primal-caster/miss-christine/parameters.js";
import * as missChristineUnit from "../../../dist/content/operators/caster/primal-caster/miss-christine/unit.js";
import * as jieyun from "../../../dist/content/operators/sniper/artilleryman/jieyun/parameters.js";
import * as jieyunUnit from "../../../dist/content/operators/sniper/artilleryman/jieyun/unit.js";
import * as greyyTheLightningbearer from "../../../dist/content/operators/sniper/flinger/greyy-the-lightningbearer/parameters.js";
import * as greyyTheLightningbearerUnit from "../../../dist/content/operators/sniper/flinger/greyy-the-lightningbearer/unit.js";
import * as tinMan from "../../../dist/content/operators/specialist/alchemist/tin-man/parameters.js";
import * as tinManUnit from "../../../dist/content/operators/specialist/alchemist/tin-man/unit.js";
import * as snowHunter from "../../../dist/content/operators/sniper/hunter/snow-hunter/parameters.js";
import * as snowHunterUnit from "../../../dist/content/operators/sniper/hunter/snow-hunter/unit.js";
import * as mitm from "../../../dist/content/operators/vanguard/tactician/mitm/parameters.js";
import * as mitmUnit from "../../../dist/content/operators/vanguard/tactician/mitm/unit.js";
import * as kichisei from "../../../dist/content/operators/sniper/spreadshooter/kichisei/parameters.js";
import * as kichiseiUnit from "../../../dist/content/operators/sniper/spreadshooter/kichisei/unit.js";
import * as fangTheFireSharpened from "../../../dist/content/operators/vanguard/charger/fang-the-fire-sharpened/parameters.js";
import * as fangTheFireSharpenedUnit from "../../../dist/content/operators/vanguard/charger/fang-the-fire-sharpened/unit.js";
import * as kjera from "../../../dist/content/operators/caster/mech-accord-caster/kjera/parameters.js";
import * as kjeraUnit from "../../../dist/content/operators/caster/mech-accord-caster/kjera/unit.js";
import * as minimalist from "../../../dist/content/operators/caster/mech-accord-caster/minimalist/parameters.js";
import * as minimalistUnit from "../../../dist/content/operators/caster/mech-accord-caster/minimalist/unit.js";
import * as swire from "../../../dist/content/operators/guard/instructor/swire/parameters.js";
import * as swireUnit from "../../../dist/content/operators/guard/instructor/swire/unit.js";
import * as olga from "../../../dist/content/operators/guard/instructor/olga/parameters.js";
import * as olgaUnit from "../../../dist/content/operators/guard/instructor/olga/unit.js";
import * as poncirus from "../../../dist/content/operators/vanguard/pioneer/poncirus/parameters.js";
import * as poncirusUnit from "../../../dist/content/operators/vanguard/pioneer/poncirus/unit.js";
import * as vulpisfoglia from "../../../dist/content/operators/vanguard/pioneer/vulpisfoglia/parameters.js";
import * as vulpisfogliaUnit from "../../../dist/content/operators/vanguard/pioneer/vulpisfoglia/unit.js";
import * as flametail from "../../../dist/content/operators/vanguard/pioneer/flametail/parameters.js";
import * as flametailUnit from "../../../dist/content/operators/vanguard/pioneer/flametail/unit.js";

// The actual coverage list belongs to this test, not to production Content.
import * as pramanix from "../../../dist/content/operators/supporter/hexer/pramanix/parameters.js";
import * as pramanixUnit from "../../../dist/content/operators/supporter/hexer/pramanix/unit.js";

import * as czerny from "../../../dist/content/operators/defender/arts-protector/czerny/parameters.js";
import * as czernyUnit from "../../../dist/content/operators/defender/arts-protector/czerny/unit.js";

import * as highmore from "../../../dist/content/operators/guard/reaper/highmore/parameters.js";
import * as highmoreUnit from "../../../dist/content/operators/guard/reaper/highmore/unit.js";

import * as ukusik from "../../../dist/content/operators/medic/chain-medic/ukusik/parameters.js";
import * as ukusikUnit from "../../../dist/content/operators/medic/chain-medic/ukusik/unit.js";

import * as aurora from "../../../dist/content/operators/defender/duelist/aurora/parameters.js";
import * as auroraUnit from "../../../dist/content/operators/defender/duelist/aurora/unit.js";

import * as underflow from "../../../dist/content/operators/defender/sentry-protector/underflow/parameters.js";
import * as underflowUnit from "../../../dist/content/operators/defender/sentry-protector/underflow/unit.js";

import * as homebound from "../../../dist/content/operators/specialist/alchemist/homebound/parameters.js";
import * as homeboundUnit from "../../../dist/content/operators/specialist/alchemist/homebound/unit.js";

import * as taraxacum from "../../../dist/content/operators/medic/watchman/taraxacum/parameters.js";
import * as taraxacumUnit from "../../../dist/content/operators/medic/watchman/taraxacum/unit.js";

import * as catherine from "../../../dist/content/operators/supporter/artificer/catherine/parameters.js";
import * as catherineUnit from "../../../dist/content/operators/supporter/artificer/catherine/unit.js";

import * as brigid from "../../../dist/content/operators/sniper/loopshooter/brigid/parameters.js";
import * as brigidUnit from "../../../dist/content/operators/sniper/loopshooter/brigid/unit.js";

import * as kazemaru from "../../../dist/content/operators/specialist/dollkeeper/kazemaru/parameters.js";
import * as kazemaruUnit from "../../../dist/content/operators/specialist/dollkeeper/kazemaru/unit.js";
import * as vinaVictoria from "../../../dist/content/operators/guard/arts-fighter/vina-victoria/parameters.js";
import * as vinaVictoriaUnit from "../../../dist/content/operators/guard/arts-fighter/vina-victoria/unit.js";
import * as viviana from "../../../dist/content/operators/guard/arts-fighter/viviana/parameters.js";
import * as vivianaUnit from "../../../dist/content/operators/guard/arts-fighter/viviana/unit.js";
import * as surtr from "../../../dist/content/operators/guard/arts-fighter/surtr/parameters.js";
import * as surtrUnit from "../../../dist/content/operators/guard/arts-fighter/surtr/unit.js";
import * as silverashTheReignfrost from "../../../dist/content/operators/vanguard/strategist/silverash-the-reignfrost/parameters.js";
import * as silverashTheReignfrostUnit from "../../../dist/content/operators/vanguard/strategist/silverash-the-reignfrost/unit.js";
import * as skadi from "../../../dist/content/operators/guard/dreadnought/skadi/parameters.js";
import * as skadiUnit from "../../../dist/content/operators/guard/dreadnought/skadi/unit.js";
import * as nearlTheRadiantKnight from "../../../dist/content/operators/guard/dreadnought/nearl-the-radiant-knight/parameters.js";
import * as nearlTheRadiantKnightUnit from "../../../dist/content/operators/guard/dreadnought/nearl-the-radiant-knight/unit.js";
import * as mountain from "../../../dist/content/operators/guard/fighter/mountain/parameters.js";
import * as mountainUnit from "../../../dist/content/operators/guard/fighter/mountain/unit.js";
import * as bellone from "../../../dist/content/operators/guard/fighter/bellone/parameters.js";
import * as belloneUnit from "../../../dist/content/operators/guard/fighter/bellone/unit.js";
import * as vigil from "../../../dist/content/operators/vanguard/tactician/vigil/parameters.js";
import * as vigilUnit from "../../../dist/content/operators/vanguard/tactician/vigil/unit.js";
import * as closure from "../../../dist/content/operators/vanguard/tactician/closure/parameters.js";
import * as closureUnit from "../../../dist/content/operators/vanguard/tactician/closure/unit.js";
import * as muelsyse from "../../../dist/content/operators/vanguard/tactician/muelsyse/parameters.js";
import * as muelsyseUnit from "../../../dist/content/operators/vanguard/tactician/muelsyse/unit.js";
import * as qiubai from "../../../dist/content/operators/guard/lord/qiubai/parameters.js";
import * as qiubaiUnit from "../../../dist/content/operators/guard/lord/qiubai/unit.js";
import * as thorns from "../../../dist/content/operators/guard/lord/thorns/parameters.js";
import * as thornsUnit from "../../../dist/content/operators/guard/lord/thorns/unit.js";
import * as pallas from "../../../dist/content/operators/guard/instructor/pallas/parameters.js";
import * as pallasUnit from "../../../dist/content/operators/guard/instructor/pallas/unit.js";
import * as hellagur from "../../../dist/content/operators/guard/soloblade/hellagur/parameters.js";
import * as hellagurUnit from "../../../dist/content/operators/guard/soloblade/hellagur/unit.js";
import * as entelechia from "../../../dist/content/operators/guard/reaper/entelechia/parameters.js";
import * as entelechiaUnit from "../../../dist/content/operators/guard/reaper/entelechia/unit.js";
import * as hoederer from "../../../dist/content/operators/guard/crusher/hoederer/parameters.js";
import * as hoedererUnit from "../../../dist/content/operators/guard/crusher/hoederer/unit.js";
import * as ulpianus from "../../../dist/content/operators/guard/crusher/ulpianus/parameters.js";
import * as ulpianusUnit from "../../../dist/content/operators/guard/crusher/ulpianus/unit.js";
import * as pepe from "../../../dist/content/operators/guard/earthshaker/pepe/parameters.js";
import * as pepeUnit from "../../../dist/content/operators/guard/earthshaker/pepe/unit.js";
import * as zimaTheRagingTide from "../../../dist/content/operators/guard/earthshaker/zima-the-raging-tide/parameters.js";
import * as zimaTheRagingTideUnit from "../../../dist/content/operators/guard/earthshaker/zima-the-raging-tide/unit.js";
import * as mlynar from "../../../dist/content/operators/guard/liberator/mlynar/parameters.js";
import * as mlynarUnit from "../../../dist/content/operators/guard/liberator/mlynar/unit.js";
import * as clementia from "../../../dist/content/operators/guard/primal-guard/clementia/parameters.js";
import * as clementiaUnit from "../../../dist/content/operators/guard/primal-guard/clementia/unit.js";
import * as talulah from "../../../dist/content/operators/guard/primal-guard/talulah/parameters.js";
import * as talulahUnit from "../../../dist/content/operators/guard/primal-guard/talulah/unit.js";
import * as irene from "../../../dist/content/operators/guard/swordmaster/irene/parameters.js";
import * as ireneUnit from "../../../dist/content/operators/guard/swordmaster/irene/unit.js";
import * as degenbrecher from "../../../dist/content/operators/guard/swordmaster/degenbrecher/parameters.js";
import * as degenbrecherUnit from "../../../dist/content/operators/guard/swordmaster/degenbrecher/unit.js";
import * as jessicaTheLiberated from "../../../dist/content/operators/defender/sentry-protector/jessica-the-liberated/parameters.js";
import * as jessicaTheLiberatedUnit from "../../../dist/content/operators/defender/sentry-protector/jessica-the-liberated/unit.js";
import * as mechanist from "../../../dist/content/operators/defender/sentry-protector/mechanist/parameters.js";
import * as mechanistUnit from "../../../dist/content/operators/defender/sentry-protector/mechanist/unit.js";
import * as penance from "../../../dist/content/operators/defender/juggernaut/penance/parameters.js";
import * as penanceUnit from "../../../dist/content/operators/defender/juggernaut/penance/unit.js";
import * as rageIronhide from "../../../dist/content/operators/defender/juggernaut/rage-ironhide/parameters.js";
import * as rageIronhideUnit from "../../../dist/content/operators/defender/juggernaut/rage-ironhide/unit.js";
import * as eunectes from "../../../dist/content/operators/defender/duelist/eunectes/parameters.js";
import * as eunectesUnit from "../../../dist/content/operators/defender/duelist/eunectes/unit.js";
import * as blemishine from "../../../dist/content/operators/defender/guardian/blemishine/parameters.js";
import * as blemishineUnit from "../../../dist/content/operators/defender/guardian/blemishine/unit.js";
import * as shu from "../../../dist/content/operators/defender/guardian/shu/parameters.js";
import * as shuUnit from "../../../dist/content/operators/defender/guardian/shu/unit.js";
import * as saria from "../../../dist/content/operators/defender/guardian/saria/parameters.js";
import * as sariaUnit from "../../../dist/content/operators/defender/guardian/saria/unit.js";
import * as yu from "../../../dist/content/operators/defender/primal-protector/yu/parameters.js";
import * as yuUnit from "../../../dist/content/operators/defender/primal-protector/yu/unit.js";
import * as fartooth from "../../../dist/content/operators/sniper/deadeye/fartooth/parameters.js";
import * as fartoothUnit from "../../../dist/content/operators/sniper/deadeye/fartooth/unit.js";
import * as lemuen from "../../../dist/content/operators/sniper/deadeye/lemuen/parameters.js";
import * as lemuenUnit from "../../../dist/content/operators/sniper/deadeye/lemuen/unit.js";
import * as w from "../../../dist/content/operators/sniper/artilleryman/w/parameters.js";
import * as wUnit from "../../../dist/content/operators/sniper/artilleryman/w/unit.js";
import * as rosmontis from "../../../dist/content/operators/sniper/flinger/rosmontis/parameters.js";
import * as rosmontisUnit from "../../../dist/content/operators/sniper/flinger/rosmontis/unit.js";
import * as archetto from "../../../dist/content/operators/sniper/marksman/archetto/parameters.js";
import * as archettoUnit from "../../../dist/content/operators/sniper/marksman/archetto/unit.js";
import * as pozemka from "../../../dist/content/operators/sniper/heavyshooter/pozemka/parameters.js";
import * as pozemkaUnit from "../../../dist/content/operators/sniper/heavyshooter/pozemka/unit.js";
import * as mon3tr from "../../../dist/content/operators/medic/chain-medic/mon3tr/parameters.js";
import * as mon3trUnit from "../../../dist/content/operators/medic/chain-medic/mon3tr/unit.js";
import * as nightingale from "../../../dist/content/operators/medic/multi-target-medic/nightingale/parameters.js";
import * as nightingaleUnit from "../../../dist/content/operators/medic/multi-target-medic/nightingale/unit.js";
import * as eyjafjallaTheHvitAska from "../../../dist/content/operators/medic/wandering-medic/eyjafjalla-the-hvit-aska/parameters.js";
import * as eyjafjallaTheHvitAskaUnit from "../../../dist/content/operators/medic/wandering-medic/eyjafjalla-the-hvit-aska/unit.js";
import * as warfarin from "../../../dist/content/operators/medic/physician/warfarin/parameters.js";
import * as warfarinUnit from "../../../dist/content/operators/medic/physician/warfarin/unit.js";
import * as lumen from "../../../dist/content/operators/medic/therapist/lumen/parameters.js";
import * as lumenUnit from "../../../dist/content/operators/medic/therapist/lumen/unit.js";
import * as medicAmiya from "../../../dist/content/operators/medic/incantation-medic/amiya/parameters.js";
import * as medicAmiyaUnit from "../../../dist/content/operators/medic/incantation-medic/amiya/unit.js";
import * as amiya from "../../../dist/content/operators/caster/core-caster/amiya/parameters.js";
import * as amiyaUnit from "../../../dist/content/operators/caster/core-caster/amiya/unit.js";
import * as hoolheyak from "../../../dist/content/operators/caster/core-caster/hoolheyak/parameters.js";
import * as hoolheyakUnit from "../../../dist/content/operators/caster/core-caster/hoolheyak/unit.js";
import * as logos from "../../../dist/content/operators/caster/core-caster/logos/parameters.js";
import * as logosUnit from "../../../dist/content/operators/caster/core-caster/logos/unit.js";
import * as ebenholz from "../../../dist/content/operators/caster/mystic-caster/ebenholz/parameters.js";
import * as ebenholzUnit from "../../../dist/content/operators/caster/mystic-caster/ebenholz/unit.js";
import * as viy from "../../../dist/content/operators/caster/mystic-caster/viy/parameters.js";
import * as viyUnit from "../../../dist/content/operators/caster/mystic-caster/viy/unit.js";
import * as blazeTheIgnitingSpark from "../../../dist/content/operators/caster/primal-caster/blaze-the-igniting-spark/parameters.js";
import * as blazeTheIgnitingSparkUnit from "../../../dist/content/operators/caster/primal-caster/blaze-the-igniting-spark/unit.js";
import * as nymph from "../../../dist/content/operators/caster/primal-caster/nymph/parameters.js";
import * as nymphUnit from "../../../dist/content/operators/caster/primal-caster/nymph/unit.js";
import * as mantra from "../../../dist/content/operators/caster/primal-caster/mantra/parameters.js";
import * as mantraUnit from "../../../dist/content/operators/caster/primal-caster/mantra/unit.js";
import * as santalla from "../../../dist/content/operators/caster/splash-caster/santalla/parameters.js";
import * as santallaUnit from "../../../dist/content/operators/caster/splash-caster/santalla/unit.js";
import * as dusk from "../../../dist/content/operators/caster/splash-caster/dusk/parameters.js";
import * as duskUnit from "../../../dist/content/operators/caster/splash-caster/dusk/unit.js";
import * as passenger from "../../../dist/content/operators/caster/chain-caster/passenger/parameters.js";
import * as passengerUnit from "../../../dist/content/operators/caster/chain-caster/passenger/unit.js";
import * as lapplandTheDecadenza from "../../../dist/content/operators/caster/mech-accord-caster/lappland-the-decadenza/parameters.js";
import * as lapplandTheDecadenzaUnit from "../../../dist/content/operators/caster/mech-accord-caster/lappland-the-decadenza/unit.js";
import * as carnelian from "../../../dist/content/operators/caster/phalanx-caster/carnelian/parameters.js";
import * as carnelianUnit from "../../../dist/content/operators/caster/phalanx-caster/carnelian/unit.js";
import * as pramanixThePrerita from "../../../dist/content/operators/caster/phalanx-caster/pramanix-the-prerita/parameters.js";
import * as pramanixThePreritaUnit from "../../../dist/content/operators/caster/phalanx-caster/pramanix-the-prerita/unit.js";
import * as angelina from "../../../dist/content/operators/supporter/decel-binder/angelina/parameters.js";
import * as angelinaUnit from "../../../dist/content/operators/supporter/decel-binder/angelina/unit.js";
import * as astgenneTheLightchaser from "../../../dist/content/operators/supporter/decel-binder/astgenne-the-lightchaser/parameters.js";
import * as astgenneTheLightchaserUnit from "../../../dist/content/operators/supporter/decel-binder/astgenne-the-lightchaser/unit.js";
import * as suzuran from "../../../dist/content/operators/supporter/decel-binder/suzuran/parameters.js";
import * as suzuranUnit from "../../../dist/content/operators/supporter/decel-binder/suzuran/unit.js";
import * as silenceTheParadigmatic from "../../../dist/content/operators/supporter/abjurer/silence-the-paradigmatic/parameters.js";
import * as silenceTheParadigmaticUnit from "../../../dist/content/operators/supporter/abjurer/silence-the-paradigmatic/unit.js";
import * as haruka from "../../../dist/content/operators/supporter/abjurer/haruka/parameters.js";
import * as harukaUnit from "../../../dist/content/operators/supporter/abjurer/haruka/unit.js";
import * as stainless from "../../../dist/content/operators/supporter/artificer/stainless/parameters.js";
import * as stainlessUnit from "../../../dist/content/operators/supporter/artificer/stainless/unit.js";
import * as gnosis from "../../../dist/content/operators/supporter/hexer/gnosis/parameters.js";
import * as gnosisUnit from "../../../dist/content/operators/supporter/hexer/gnosis/unit.js";
import * as skadiTheCorruptingHeart from "../../../dist/content/operators/supporter/bard/skadi-the-corrupting-heart/parameters.js";
import * as skadiTheCorruptingHeartUnit from "../../../dist/content/operators/supporter/bard/skadi-the-corrupting-heart/unit.js";
import * as civilightEterna from "../../../dist/content/operators/supporter/bard/civilight-eterna/parameters.js";
import * as civilightEternaUnit from "../../../dist/content/operators/supporter/bard/civilight-eterna/unit.js";
import * as tragodia from "../../../dist/content/operators/supporter/ritualist/tragodia/parameters.js";
import * as tragodiaUnit from "../../../dist/content/operators/supporter/ritualist/tragodia/unit.js";
import * as toska from "../../../dist/content/operators/supporter/supportive-ranger/toska/parameters.js";
import * as toskaUnit from "../../../dist/content/operators/supporter/supportive-ranger/toska/unit.js";
import * as thornsTheLodestar from "../../../dist/content/operators/specialist/alchemist/thorns-the-lodestar/parameters.js";
import * as thornsTheLodestarUnit from "../../../dist/content/operators/specialist/alchemist/thorns-the-lodestar/unit.js";
import * as mizuki from "../../../dist/content/operators/specialist/ambusher/mizuki/parameters.js";
import * as mizukiUnit from "../../../dist/content/operators/specialist/ambusher/mizuki/unit.js";
import * as specterTheUnchained from "../../../dist/content/operators/specialist/dollkeeper/specter-the-unchained/parameters.js";
import * as specterTheUnchainedUnit from "../../../dist/content/operators/specialist/dollkeeper/specter-the-unchained/unit.js";
import * as gladiia from "../../../dist/content/operators/specialist/hookmaster/gladiia/parameters.js";
import * as gladiiaUnit from "../../../dist/content/operators/specialist/hookmaster/gladiia/unit.js";
import * as lee from "../../../dist/content/operators/specialist/merchant/lee/parameters.js";
import * as leeUnit from "../../../dist/content/operators/specialist/merchant/lee/unit.js";
import * as weedy from "../../../dist/content/operators/specialist/push-stroker/weedy/parameters.js";
import * as weedyUnit from "../../../dist/content/operators/specialist/push-stroker/weedy/unit.js";

function entry(parameters, unit, column, modules, skillCount = 2, level = 70) {
    const positions = (Array.isArray(column) ? column : [column]).map(x => [x, 0]);
    return { id: parameters.operatorId, resolve: parameters.resolve, unit, positions, modules, skillCount, level };
}
const roster = [
    entry(estelle, estelleUnit, 0, ["uniequip_002_estell"]),
    entry(mousse, mousseUnit, 0, ["uniequip_002_frncat"]),
    entry(matterhorn, matterhornUnit, 0, ["uniequip_002_yak"]),
    entry(indigo, indigoUnit, 1, ["uniequip_002_indigo"]),
    entry(click, clickUnit, 1, ["uniequip_002_cammou"]),
    entry(jackie, jackieUnit, 0, ["uniequip_002_jaksel"]),
    entry(frostleaf, frostleafUnit, 0, ["uniequip_002_frostl"]),
    entry(chestnut, chestnutUnit, 1, ["uniequip_002_chnut"]),
    entry(earthspirit, earthspiritUnit, 1, ["uniequip_002_skgoat"]),
    entry(bubble, bubbleUnit, 0, ["uniequip_002_bubble"]),
    entry(cuora, cuoraUnit, 0, ["uniequip_002_snakek"]),
    entry(gravel, gravelUnit, 0, ["uniequip_002_gravel"]),
    entry(cloudtrail, cloudtrailUnit, 0, []),
    entry(podenco, podencoUnit, 1, ["uniequip_002_podego"]),
    entry(utage, utageUnit, 0, ["uniequip_002_utage"]),
    entry(ethan, ethanUnit, 0, ["uniequip_002_ethan"]),
    entry(roberta, robertaUnit, 0, ["uniequip_002_robrta"]),
    entry(aurora, auroraUnit, 0, ["uniequip_002_aurora"]),
    entry(underflow, underflowUnit, 0, ["uniequip_002_udflow"]),
    entry(homebound, homeboundUnit, 1, ["uniequip_002_hbound"]),
    entry(taraxacum, taraxacumUnit, 1, []),
];
const fiveStarRoster = [
    entry(specter, specterUnit, 0, ["uniequip_002_ghost"]),
    entry(wildMane, wildManeUnit, 0, ["uniequip_002_wildmn"]),
    entry(greythroat, greythroatUnit, 1, ["uniequip_002_swllow"]),
    entry(varkis, varkisUnit, 0, ["uniequip_002_varkis"]),
    entry(quercus, quercusUnit, 1, ["uniequip_002_quercu"]),
    entry(bison, bisonUnit, 0, ["uniequip_002_bison"]),
    entry(leto, letoUnit, 0, ["uniequip_002_leto"]),
    entry(lappland, lapplandUnit, 0, ["uniequip_002_whitew"]),
    entry(meteorite, meteoriteUnit, 1, ["uniequip_002_meteo"]),
    entry(branch, branchUnit, 0, ["uniequip_002_branch"]),
    entry(caleido, caleidoUnit, 0, ["uniequip_002_caledo"]),
    entry(bluePoison, bluePoisonUnit, 1, ["uniequip_002_bluep"]),
    entry(istina, istinaUnit, 1, ["uniequip_002_glassb"]),
    entry(astesia, astesiaUnit, 0, ["uniequip_002_astesi"]),
    entry(sideroca, siderocaUnit, 0, ["uniequip_002_sidero"]),
    entry(harold, haroldUnit, 1, ["uniequip_002_harold"]),
    entry(andreana, andreanaUnit, 1, ["uniequip_002_cuttle"]),
    entry(aosta, aostaUnit, 1, ["uniequip_002_aosta"]),
    entry(roseSalt, roseSaltUnit, 1, ["uniequip_002_rosesa"]),
    entry(ripresa, ripresaUnit, 1, ["uniequip_002_liesel"]),
    entry(astgenne, astgenneUnit, 1, ["uniequip_002_halo"]),
    entry(papyrus, papyrusUnit, 1, ["uniequip_002_papyrs"]),
    entry(diamante, diamanteUnit, 1, ["uniequip_002_kaitou"]),
    entry(missChristine, missChristineUnit, 1, ["uniequip_002_christ"]),
    entry(jieyun, jieyunUnit, 1, ["uniequip_002_bdhkgt"]),
    entry(greyyTheLightningbearer, greyyTheLightningbearerUnit, 1, ["uniequip_002_greyy2"]),
    entry(tinMan, tinManUnit, 1, ["uniequip_002_tinman"]),
    entry(snowHunter, snowHunterUnit, 1, ["uniequip_002_snhunt"]),
    entry(mitm, mitmUnit, 1, ["uniequip_002_mitm"]),
    entry(kichisei, kichiseiUnit, 1, ["uniequip_002_kichi"]),
    entry(fangTheFireSharpened, fangTheFireSharpenedUnit, 0, ["uniequip_002_fang2"]),
    entry(kjera, kjeraUnit, 1, ["uniequip_002_kjera"]),
    entry(minimalist, minimalistUnit, 1, ["uniequip_002_malist"]),
    entry(swire, swireUnit, 0, ["uniequip_002_swire"]),
    entry(olga, olgaUnit, 0, ["uniequip_002_alga"]),
    entry(poncirus, poncirusUnit, 0, ["uniequip_002_buildr"]),
    entry(pramanix, pramanixUnit, 1, ["uniequip_002_slbell"]),
    entry(czerny, czernyUnit, 0, ["uniequip_002_pianst"]),
    entry(highmore, highmoreUnit, 0, ["uniequip_002_highmo"]),
    entry(ukusik, ukusikUnit, 1, ["uniequip_002_turdus"]),
    entry(catherine, catherineUnit, 0, ["uniequip_002_cathy"]),
    entry(brigid, brigidUnit, 1, ["uniequip_002_brigid"]),
    entry(kazemaru, kazemaruUnit, 0, ["uniequip_002_kazema"]),
].map(entry => ({ ...entry, level: 80 }));
const sixStarRoster = [
    entry(eyjafjalla, eyjafjallaUnit, 1, ["uniequip_002_amgoat", "uniequip_003_amgoat"], 3, 90),
    entry(mudrock, mudrockUnit, 0, ["uniequip_002_mudrok"], 3, 90),
    entry(vulpisfoglia, vulpisfogliaUnit, 0, ["uniequip_002_vulpis", "uniequip_003_vulpis"], 3, 90),
    entry(flametail, flametailUnit, 0, ["uniequip_003_flamtl", "uniequip_002_flamtl"], 3, 90),
    entry(vinaVictoria, vinaVictoriaUnit, 0, ["uniequip_002_siege2", "uniequip_003_siege2"], 3, 90),
    entry(viviana, vivianaUnit, 0, ["uniequip_002_vvana", "uniequip_003_vvana"], 3, 90),
    entry(surtr, surtrUnit, 0, ["uniequip_002_surtr", "uniequip_003_surtr"], 3, 90),
    entry(silverashTheReignfrost, silverashTheReignfrostUnit, 0, ["uniequip_002_svash2"], 3, 90),
    entry(skadi, skadiUnit, 0, ["uniequip_002_skadi", "uniequip_003_skadi"], 3, 90),
    entry(nearlTheRadiantKnight, nearlTheRadiantKnightUnit, 0, ["uniequip_002_nearl2", "uniequip_003_nearl2"], 3, 90),
    entry(mountain, mountainUnit, 0, ["uniequip_002_f12yin", "uniequip_003_f12yin"], 3, 90),
    entry(bellone, belloneUnit, 0, ["uniequip_002_demetr"], 3, 90),
    entry(vigil, vigilUnit, 1, ["uniequip_002_vigil", "uniequip_003_vigil"], 3, 90),
    entry(closure, closureUnit, 1, ["uniequip_002_closur"], 3, 90),
    entry(muelsyse, muelsyseUnit, 1, ["uniequip_002_mlyss", "uniequip_003_mlyss", "uniequip_004_mlyss"], 3, 90),
    entry(qiubai, qiubaiUnit, 0, ["uniequip_002_qiubai", "uniequip_003_qiubai"], 3, 90),
    entry(thorns, thornsUnit, 0, ["uniequip_002_thorns", "uniequip_003_thorns"], 3, 90),
    entry(pallas, pallasUnit, 0, ["uniequip_002_pallas", "uniequip_003_pallas"], 3, 90),
    entry(hellagur, hellagurUnit, 0, ["uniequip_002_helage", "uniequip_003_helage"], 3, 90),
    entry(entelechia, entelechiaUnit, 0, ["uniequip_002_etlchi", "uniequip_003_etlchi"], 3, 90),
    entry(hoederer, hoedererUnit, 0, ["uniequip_002_hodrer", "uniequip_003_hodrer"], 3, 90),
    entry(ulpianus, ulpianusUnit, 0, ["uniequip_002_ulpia", "uniequip_003_ulpia"], 3, 90),
    entry(pepe, pepeUnit, 0, ["uniequip_002_pepe", "uniequip_003_pepe"], 3, 90),
    entry(zimaTheRagingTide, zimaTheRagingTideUnit, 0, ["uniequip_002_headb2"], 3, 90),
    entry(mlynar, mlynarUnit, 0, ["uniequip_002_mlynar"], 3, 90),
    entry(clementia, clementiaUnit, 0, [], 3, 90),
    entry(talulah, talulahUnit, 0, [], 3, 90),
    entry(irene, ireneUnit, 0, ["uniequip_002_irene", "uniequip_003_irene", "uniequip_004_irene"], 3, 90),
    entry(degenbrecher, degenbrecherUnit, 0, ["uniequip_002_blkkgt", "uniequip_003_blkkgt"], 3, 90),
    entry(jessicaTheLiberated, jessicaTheLiberatedUnit, 0, ["uniequip_002_jesca2", "uniequip_003_jesca2"], 3, 90),
    entry(mechanist, mechanistUnit, 0, ["uniequip_002_mcnist"], 3, 90),
    entry(penance, penanceUnit, 0, ["uniequip_002_judge", "uniequip_003_judge"], 3, 90),
    entry(rageIronhide, rageIronhideUnit, 0, ["uniequip_002_acrbot"], 1, 90),
    entry(eunectes, eunectesUnit, 0, ["uniequip_002_zumama", "uniequip_003_zumama", "uniequip_004_zumama"], 3, 90),
    entry(blemishine, blemishineUnit, 0, ["uniequip_002_blemsh", "uniequip_003_blemsh"], 3, 90),
    entry(shu, shuUnit, 0, ["uniequip_002_shu", "uniequip_003_shu"], 3, 90),
    entry(saria, sariaUnit, 0, ["uniequip_002_demkni", "uniequip_003_demkni"], 3, 90),
    entry(yu, yuUnit, 0, ["uniequip_002_yu"], 3, 90),
    entry(fartooth, fartoothUnit, 1, ["uniequip_002_fartth", "uniequip_003_fartth"], 3, 90),
    entry(lemuen, lemuenUnit, 1, ["uniequip_002_lemuen", "uniequip_003_lemuen"], 3, 90),
    entry(w, wUnit, 1, ["uniequip_002_cqbw", "uniequip_003_cqbw"], 3, 90),
    entry(rosmontis, rosmontisUnit, 1, ["uniequip_002_rosmon", "uniequip_003_rosmon"], 3, 90),
    entry(archetto, archettoUnit, 1, ["uniequip_002_archet", "uniequip_003_archet", "uniequip_004_archet"], 3, 90),
    entry(pozemka, pozemkaUnit, 1, ["uniequip_002_bgsnow", "uniequip_003_bgsnow"], 3, 90),
    entry(mon3tr, mon3trUnit, 1, ["uniequip_002_monstr"], 3, 90),
    entry(nightingale, nightingaleUnit, 1, ["uniequip_002_cgbird", "uniequip_003_cgbird"], 3, 90),
    entry(eyjafjallaTheHvitAska, eyjafjallaTheHvitAskaUnit, 1, ["uniequip_002_agoat2", "uniequip_003_agoat2"], 3, 90),
    entry(warfarin, warfarinUnit, 1, ["uniequip_002_bldsk"], 2, 80),
    entry(lumen, lumenUnit, 1, ["uniequip_002_lumen", "uniequip_003_lumen"], 3, 90),
    entry(medicAmiya, medicAmiyaUnit, 1, ["uniequip_002_amiya3"], 2, 80),
    entry(amiya, amiyaUnit, 1, ["uniequip_002_amiya"], 3, 80),
    entry(hoolheyak, hoolheyakUnit, 1, ["uniequip_002_heyak", "uniequip_003_heyak", "uniequip_004_heyak"], 3, 90),
    entry(logos, logosUnit, 1, ["uniequip_002_logos", "uniequip_003_logos"], 3, 90),
    entry(ebenholz, ebenholzUnit, 1, ["uniequip_002_ebnhlz", "uniequip_003_ebnhlz", "uniequip_004_ebnhlz"], 3, 90),
    entry(viy, viyUnit, 1, ["uniequip_002_veen"], 3, 90),
    entry(blazeTheIgnitingSpark, blazeTheIgnitingSparkUnit, 1, ["uniequip_002_blaze2", "uniequip_003_blaze2"], 3, 90),
    entry(nymph, nymphUnit, 1, ["uniequip_002_nymph", "uniequip_003_nymph"], 3, 90),
    entry(mantra, mantraUnit, 1, ["uniequip_002_mantra"], 3, 90),
    entry(santalla, santallaUnit, 1, ["uniequip_002_sntlla"], 2, 80),
    entry(dusk, duskUnit, 1, ["uniequip_002_dusk", "uniequip_003_dusk", "uniequip_004_dusk"], 3, 90),
    entry(passenger, passengerUnit, 1, ["uniequip_002_pasngr", "uniequip_003_pasngr", "uniequip_004_pasngr"], 3, 90),
    entry(lapplandTheDecadenza, lapplandTheDecadenzaUnit, 1, ["uniequip_002_whitw2"], 3, 90),
    entry(carnelian, carnelianUnit, 1, ["uniequip_002_billro", "uniequip_003_billro"], 3, 90),
    entry(pramanixThePrerita, pramanixThePreritaUnit, 1, ["uniequip_002_sbell2"], 3, 90),
    entry(angelina, angelinaUnit, 1, ["uniequip_002_aglina", "uniequip_003_aglina", "uniequip_004_aglina"], 3, 90),
    entry(astgenneTheLightchaser, astgenneTheLightchaserUnit, 1, ["uniequip_002_halo2", "uniequip_003_halo2"], 3, 90),
    entry(suzuran, suzuranUnit, 1, ["uniequip_002_lisa", "uniequip_003_lisa"], 3, 90),
    entry(silenceTheParadigmatic, silenceTheParadigmaticUnit, 1, ["uniequip_002_slent2", "uniequip_003_slent2"], 3, 90),
    entry(haruka, harukaUnit, 1, ["uniequip_002_haruka"], 3, 90),
    entry(stainless, stainlessUnit, 0, ["uniequip_002_ironmn", "uniequip_003_ironmn"], 3, 90),
    entry(gnosis, gnosisUnit, 1, ["uniequip_002_gnosis", "uniequip_003_gnosis", "uniequip_004_gnosis"], 3, 90),
    entry(skadiTheCorruptingHeart, skadiTheCorruptingHeartUnit, 1, ["uniequip_002_skadi2", "uniequip_003_skadi2"], 3, 90),
    entry(civilightEterna, civilightEternaUnit, 1, ["uniequip_002_cetsyr"], 3, 90),
    entry(tragodia, tragodiaUnit, 1, ["uniequip_002_phatm2"], 3, 90),
    entry(toska, toskaUnit, 1, [], 3, 90),
    entry(thornsTheLodestar, thornsTheLodestarUnit, 1, ["uniequip_002_thorn2", "uniequip_003_thorn2"], 3, 90),
    entry(mizuki, mizukiUnit, 0, ["uniequip_002_mizuki", "uniequip_003_mizuki", "uniequip_004_mizuki"], 3, 90),
    entry(specterTheUnchained, specterTheUnchainedUnit, 0, ["uniequip_002_ghost2", "uniequip_003_ghost2", "uniequip_004_ghost2"], 3, 90),
    entry(gladiia, gladiiaUnit, [0, 1], ["uniequip_002_glady", "uniequip_003_glady"], 3, 90),
    entry(lee, leeUnit, 0, ["uniequip_002_lmlee", "uniequip_003_lmlee"], 3, 90),
    entry(weedy, weedyUnit, [0, 1], ["uniequip_002_weedy", "uniequip_003_weedy"], 3, 90),
];
const mel = entry(melantha, melanthaUnit, 0, [], 1, 55);

const base = { elite: 2, trust: 100, skillLevel: 10 };
function configuration(entry, skillIndex = 0, module = null) {
    return {
        ...base, level: entry.level, potential: tables.characters[entry.id].potentialRanks.length + 1, skillIndex, module,
        ...(entry === mel ? { elite: 1, skillLevel: 7 } : {}),
    };
}

function card(entry, selection) {
    const parameters = entry.resolve(selection, tables);
    const definition = entry.unit.createCard(parameters);
    const unitDefinition = entry.unit.create(parameters);
    const skillId = tables.characters[entry.id].skills[selection.skillIndex].skillId;
    assert.equal(unitDefinition.id, entry.id);
    assert.equal(unitDefinition.skill.definition.id, skillId);
    return { definition, unitDefinition };
}

function battle(initialCards) {
    const tiles = Tiles.empty()
        .add(createTile({ terrain: normal.create({}), initial: {
            elevation: "LOWLAND", placement: "MELEE", passability: "ALL", walkCost: 1,
            allowsBlocking: true, siteCondition: null, collision: null,
        } }))
        .add(createTile({ terrain: normal.create({}), initial: {
            elevation: "HIGHLAND", placement: "RANGED", passability: "FLY_ONLY", walkCost: 1,
            allowsBlocking: false, siteCondition: null, collision: null,
        } }));
    return initialize({
        map: createMap(1, 2, tiles, [], []), moveMultiplier: 1, pushMultiplier: 0.5, rngState: 11,
        schedule: { waves: [], branches: {} }, lifePoints: { balance: 3, temporary: 0 },
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: 30 }, slot: { limit: 9 } },
        initialCards, initialEffects: [], initialUnits: [],
    });
}

const operators = [...roster, ...fiveStarRoster, ...sixStarRoster, mel];

test("each supported operator deploys its real card and binds each selected skill", () => {
    for (const entry of operators) {
        for (let skillIndex = 0; skillIndex < entry.skillCount; skillIndex++) {
            const { definition, unitDefinition } = card(entry, configuration(entry, skillIndex));
            if (skillIndex !== 0) continue;
            const state = battle([initialCard({ definition, unitDefinition })]);
            const [hand] = cards.all(state);
            assert.deepEqual(cards.positions(state, hand.ref), entry.positions, entry.id);
            for (const tilePosition of entry.positions) {
                const deployed = cards.deploy(state, {
                    card: hand.ref, tilePosition, direction: "RIGHT", quote: null,
                });
                const [ref] = hand.ref.get(deployed).units;
                const unit = ref?.get(deployed);
                assert.equal(unit?.definition.id, entry.id);
                assert.equal(unit.skill.definition.id, unitDefinition.skill.definition.id);
            }
        }
    }
});

test("each supported module stage constructs real operator and card definitions", () => {
    for (const entry of operators) {
        for (const id of entry.modules) {
            for (const level of [1, 2, 3]) {
                card(entry, configuration(entry, 0, { id, level }));
            }
        }
    }
});

test("operator content rejects real advanced modules outside its supported list", () => {
    for (const entry of operators) {
        const available = (tables.equipment.charEquip[entry.id] ?? [])
            .filter(id => tables.equipment.equipDict[id].type === "ADVANCED");
        for (const id of available.filter(id => !entry.modules.includes(id))) {
            assert.throws(() => entry.resolve(configuration(entry, 0, { id, level: 1 }), tables), /unsupported module/, id);
        }
    }
    const foreign = { id: "uniequip_002_mudrok", level: 1 };
    assert.throws(() => mel.resolve(configuration(mel, 0, foreign), tables), /unsupported module/);
});
