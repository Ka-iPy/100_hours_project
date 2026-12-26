import { Campaign } from "../models/Campaign.js";
import { Character } from "../models/Character.js";
import { lanAddresses } from "../utils/lan.js";
import { hall } from "./mainController.js";

function index(req, res, error = "") {
  const user = req.session.user;
  if (user.role === "player") {
    if (!error) return res.redirect("/hall#party");
    return hall(req, res.status(400), error);
  }
  res.status(error ? 400 : 200).render("campaigns", {
    campaigns: Campaign.forProfile(user), username: user.username, error, form: req.body || {},
  });
}

function text(value, limit) {
  return typeof value === "string" && value.length <= limit ? value.trim() : null;
}

function save(res, campaign) {
  campaign.save();
  res.redirect(303, `/campaigns/${campaign.id}`);
}

function forMember(handler) {
  return (req, res) => {
    const user = req.session.user;
    const campaign = Campaign.all().find(c => c.id === req.params.id && c.includes(user));
    if (!campaign) return res.sendStatus(404);
    return handler(req, res, campaign, user);
  };
}

function forDM(handler) {
  return forMember((req, res, campaign, user) => {
    if (campaign.dm.id !== user.id) return res.sendStatus(403);
    return handler(req, res, campaign);
  });
}

export default {
  index: (req, res) => index(req, res),

  create(req, res) {
    const name = text(req.body?.name, 80);
    const description = text(req.body?.description ?? "", 2000);
    if (!name || description === null) {
      return index(req, res, "Enter a campaign name of up to 80 characters. The description can have up to 2,000 characters.");
    }
    const edition = req.body.edition === "2024" ? "2024" : "2014";
    save(res, new Campaign(req.session.user, name, description, edition));
  },

  join(req, res) {
    const { id, username } = req.session.user;
    const code = text(req.body?.code, 64)?.toLowerCase().replace(/[\s-]/g, "");
    const campaign = Campaign.all().find(c => c.code === code);
    if (!campaign) return index(req, res, "Invalid invite code. Ask your DM for the current code.");
    if (campaign.dm.id === id || campaign.includes(req.session.user)) return index(req, res, "You’re already in this campaign.");
    const character = Character.summariesForPlayer(id).find(c => c.id === req.body.characterId);
    if (!character) return index(req, res, "Choose a character from your hall.");
    campaign.members.push({ id, username, characterId: character.id });
    save(res, campaign);
  },

  show: forMember((req, res, campaign, user) => {
    res.render("campaign", {
      campaign: campaign.details(user), username: user.username,
      addresses: campaign.dm.id === user.id && !res.locals.desktop ? lanAddresses(req.socket) : [],
    });
  }),

  settings: forDM((req, res, campaign) => {
    const description = text(req.body?.description, 2000);
    const notes = text(req.body?.notes, 20000);
    if (description === null || notes === null) return res.status(400).send("Invalid description or notes.");
    Object.assign(campaign, { description, notes });
    save(res, campaign);
  }),

  rotate: forDM((req, res, campaign) => {
    campaign.rotateInvite();
    save(res, campaign);
  }),

  leave: forMember((req, res, campaign, user) => {
    if (campaign.dm.id === user.id) return res.sendStatus(403);
    campaign.members = campaign.members.filter(member => member.id !== user.id);
    campaign.save();
    res.redirect(303, "/hall#party");
  }),
};
