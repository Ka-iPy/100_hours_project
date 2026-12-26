import { Character } from "../models/Character.js";
import { Campaign } from "../models/Campaign.js";

export function index(req, res) {
  res.render("index");
}

export function loginPage(req, res) {
  res.render("login");
}

export function signupPage(req, res) {
  res.render("signup");
}
// Notice it uses EJS variables
export function hall(req, res, error = "") {
  const characters = Character.summariesForPlayer(req.session.user.id);
  res.render("hall", {
    username: req.session.user.username,
    userID: req.session.user.id,
    characters,
    campaigns: Campaign.forProfile(req.session.user),
    error,
    form: req.body || {},
  });
}
