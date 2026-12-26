import bcrypt from "bcrypt";
import crypto from "crypto";
import User from "../models/User.js";

const SALT_ROUNDS = 10;

export async function signup(req, res) {
  const { username, password } = req.body || {};

  if (typeof username !== "string" || !username.trim() || typeof password !== "string" || !password) {
    req.flash("error", "Username and password are required");
    return res.redirect("/signup");
  }

  if (User.findByUsername(username)) {
    req.flash("error", "Username already exists");
    return res.redirect("/signup");
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  if (!User.save({ id: crypto.randomUUID(), username, password: hashedPassword })) {
    req.flash("error", "Username already exists");
    return res.redirect("/signup");
  }

  req.flash("success", "Account created! Please log in.");
  res.redirect("/login");
}

export async function login(req, res, next) {
  const { username, password } = req.body || {};

  const user = User.findByUsername(username);

  if (!user?.id || typeof password !== "string" || !(await bcrypt.compare(password, user.password))) {
    req.flash("error", "Invalid username or password");
    return res.redirect("/login");
  }
  const destination = req.session.openCampaigns ? "/hall#party" : "/hall";
  req.session.regenerate((error) => {
    if (error) return next(error);
    req.session.user = { id: user.id, username: user.username, role: "player" };
    req.session.save((err) => err ? next(err) : res.redirect(destination));
  });
}

export function logout(req, res, next) {
  req.session.destroy((error) => error ? next(error) : res.redirect("/"));
}
