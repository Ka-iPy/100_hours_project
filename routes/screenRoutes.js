import express from "express";

import screen from "../controllers/screenController.js";

const router = express.Router();
const base = "/campaigns/:id/screen";

// Mounted after /campaigns authentication. The public display has separate
// member/link authorization and can only request the explicit projection.
router.get(base, screen.screen);
router.get(`${base}/state`, screen.load);
router.put(`${base}/state`, screen.save);
router.get(`${base}/catalog`, screen.catalog);
router.get(`${base}/versions/:revision`, screen.snapshot);
router.get(`${base}/export`, screen.export);
router.get(`${base}/sheets/:sheet`, screen.refresh);
router.get(`${base}/media/:file`, screen.media);
router.put(`${base}/media/:file`, express.raw({ type: "application/octet-stream", limit: "16mb" }), screen.upload);
router.post(`${base}/link`, screen.link);
router.get("/campaigns/:id/health", screen.stats);
router.put("/campaigns/:id/health", screen.updateHealth);
router.get("/table/:id", screen.table);
router.get("/table/:id/live", screen.live);
router.get("/table/:id/visual/:file", screen.visual);

export default router;
