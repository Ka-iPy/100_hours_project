import express from "express";
import * as apiController from "../controllers/apiController.js";
import characterController from "../controllers/characterController.js";

const router = express.Router();

router.get("/spells/context/:className/:level", apiController.getSpellContext);
router.get("/spellbook", apiController.getSpellbook);
router.get("/equipment/class/:className", apiController.getStartingEquipment);

router.get("/sidekicks", apiController.getSidekicks);
router.get("/class-features", apiController.getClassFeatures);
router.get("/lookup", apiController.lookupEntity);
router.get("/:collection", apiController.getCollection);
router.get("/relationships/feat-origin/:name", apiController.getFeatOrigin);
router.get("/relationships/subclass-feature-parent", apiController.getSubclassFeatureParent);
router.get("/relationships/subrace-parent", apiController.getSubraceParent);
router.get("/character/:id/sources/:attribute", (req, res, next) => {
  if (req.session.user?.role === "dm") return res.sendStatus(403);
  next();
}, characterController.getCharacterSources);

export default router;
