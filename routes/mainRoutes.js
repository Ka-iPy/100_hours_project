import express from "express";
import * as mainController from "../controllers/mainController.js";
import characterController from "../controllers/characterController.js";
import campaigns from "../controllers/campaignController.js";
import screenRoutes from "./screenRoutes.js";

const router = express.Router();

/** Redirect to /login when the visitor has no session user. */
function requireLogin(req, res, next) {
  if (!req.session.user?.id) {
    if (req.is("json")) return res.status(401).json({ error: "Please sign in first." });
    if (req.method === "GET" && req.originalUrl === "/campaigns") req.session.openCampaigns = true;
    req.flash("error", "Please log in first.");
    return res.redirect("/login");
  }
  next();
}

router.get("/", mainController.index);
router.get("/login", mainController.loginPage);
router.get("/signup", mainController.signupPage);
router.post("/switch-profile", requireLogin, (req, res) => {
  if (!["dm", "player"].includes(req.body?.role)) return res.sendStatus(400);
  req.session.user.role = req.body.role;
  res.redirect(303, req.body.role === "dm" ? "/campaigns" : "/hall");
});
router.use(["/hall", "/campaigns", "/createCharacter", "/character"], (req, res, next) => {
  if (req.session.user && !req.session.user.role) req.session.user.role = "player";
  res.set("Cache-Control", "no-store");
  next();
});
const only = role => (req, res, next) => req.session.user?.role === role ? next() : res.sendStatus(403);
router.use(["/character", "/createCharacter"], (req, res, next) => {
  if (req.session.user?.role === "dm") return res.sendStatus(403);
  next();
});
router.get("/hall", requireLogin, (req, res) => {
  if (req.session.user.role === "dm") return res.redirect("/campaigns");
  return mainController.hall(req, res);
});
router.use("/campaigns", requireLogin);
router.use(screenRoutes);
router.get("/campaigns", campaigns.index);
router.post("/campaigns", only("dm"), campaigns.create);
router.post("/campaigns/join", only("player"), campaigns.join);
router.get("/campaigns/:id", campaigns.show);
router.post("/campaigns/:id/settings", only("dm"), campaigns.settings);
router.post("/campaigns/:id/invite", only("dm"), campaigns.rotate);
router.post("/campaigns/:id/leave", only("player"), campaigns.leave);
router.get("/createCharacter", requireLogin, characterController.getCharacterCreator);
router.get("/createCharacter/catalog.js", requireLogin, characterController.getCreatorCatalog);
router.post("/createCharacter/preview", requireLogin, characterController.previewCharacter);
router.post("/createCharacter", requireLogin, characterController.createCharacter);
router.get("/character/:id", characterController.getCharacter);
router.get("/character/:id/markdown", characterController.downloadMarkdown);
router.put("/character/:id/advance", requireLogin, characterController.advanceCharacter);
router.put("/character/:id", characterController.updateCharacter);
router.delete("/character/:id", characterController.deleteCharacter);

export default router;
