import { ruleIndex } from "./CatalogEngine.js";
import { invalid } from "./ConditionEngine.js";
import { prerequisites, setStory } from "./PrerequisiteEngine.js";
import { completedBuild } from "./AdvancementLimits.js";
import { carryProgress, creatorInput } from "./CreationRecord.js";
import { CharacterBuilder } from "../CharacterBuilder.js";

function record(char, entry) {
  const entries = char.encounter.decisions ??= [];
  entries.push({ ...entry, revision: char.revision, player: char.playerID, at: new Date().toISOString() });
  if (entries.length > 250) entries.shift();
}

export function recordCampaign(char, old) {
  const { campaigns, renown } = char.encounter;
  const before = old?.encounter || {};
  if ((campaigns?.[0] || "") === (before.campaigns?.[0] || "") && (renown ?? null) === (before.renown ?? null)) return;
  record(char, { source: "campaign", campaign: campaigns?.[0] || null, renown: renown ?? null });
}

export function ruleDecision(char, rule, previous, approval) {
  if (approval == null) approval = previous?.approval || "unknown";
  if (!["unknown", "approved", "revoked"].includes(approval)) invalid("Invalid table decision");
  rule.approval = approval;
  if (previous?.approval !== approval || previous?.note !== rule.note)
    record(char, { source: rule.id, approval, note: rule.note });
}

export function recheckRulings(char, loader) {
  if (!char.encounter.rulings?.length) return;
  const index = ruleIndex(loader);
  for (const rule of char.encounter.rulings) {
    const record = index.get(rule.id);
    const result = record && prerequisites(char, record.entity.prerequisite || record.parent.prerequisite, { loader });
    rule.reason = !record ? "Catalog source unavailable" : rule.approval === "revoked" ? "Table approval revoked" :
      result.ok || (result.manual && rule.approval === "approved") ? "" : result.reason;
    rule.status = !rule.reason ? "satisfied" : rule.approval !== "revoked" && result?.manual ? "unknown" : "unmet";
  }
}

export function changeStory(char, action, loader) {
  const previous = { encounter: { campaigns: char.encounter.campaigns, renown: char.encounter.renown } };
  const input = { encounter: {} };
  setStory(input, action.campaign, action.renown);
  const relevant = char.creation && (char.encounter.blockedOrigins?.length ||
    char.backgrounds.some(bg => loader.getBackground(...bg.sourceId.split("|"))?.prerequisite?.some(p => p.campaign)) ||
    char.feats.some(f => loader.getFeat(f.name, f.source.sourceId.split("|").at(-1))?.prerequisite?.some(p => p.campaign)));
  if (relevant && (char.encounter.campaigns?.[0] || "") !== (action.campaign || "")) {
    const { inputs: i } = creatorInput(char, loader);
    const first = { ...i, name: i.className, source: i.classSource };
    const next = new CharacterBuilder(loader).build({
      ...i, previous: char, backgrounds: [{ name: i.background, source: i.backgroundSource }],
      classes: [first, ...i.additionalClasses], abilityScores: i.stats, reconsider: true,
      campaign: action.campaign, renown: action.renown,
    });
    const creation = structuredClone(char.creation);
    creation.heldSelections = Object.fromEntries(Object.entries(i.featureSelections).filter(([k]) => !next.featureSelections[k]));
    creation.pending = [
      ...creation.pending.filter(c => c.step !== 5),
      ...next.pendingFeatureSelections.map(c => ({ label: c.featureName, count: c.count, step: 5 })),
    ];
    creation.remaining = creation.pending.reduce((n, p) => n + p.count, 0);
    creation.status = creation.remaining ? "draft" : next.ruleWarnings.length ? "review" : "ready";
    creation.lastComplete = creation.status === "ready" ? undefined : completedBuild(char);
    next.creation = creation;
    carryProgress(next, char);
    next.advancements = char.advancements;
    Object.assign(char, next);
  } else Object.assign(char.encounter, input.encounter);
  recordCampaign(char, previous);
}
