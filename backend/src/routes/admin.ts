import { Router } from "express";
import AdminController from "../controllers/admin.js";
import { requireAdmin } from "../middleware/admin-auth.js";

const router = Router();

router.use(requireAdmin);

router.get("/overview", AdminController.overview);

router.get("/users", AdminController.listUsers);
router.post("/users", AdminController.createUser);
router.patch("/users/:id", AdminController.updateUser);

router.get("/bots", AdminController.listBots);
router.post("/bots", AdminController.createBot);
router.get("/bots/:id", AdminController.getBot);
router.delete("/bots/:id", AdminController.deleteBot);
router.post("/bots/:id/start", (req, res) =>
  AdminController.setBotStatus(req, res, "running"),
);
router.post("/bots/:id/stop", (req, res) =>
  AdminController.setBotStatus(req, res, "stopped"),
);
router.post("/bots/:id/disable", (req, res) =>
  AdminController.setBotStatus(req, res, "disabled"),
);

router.get("/logs", AdminController.listLogs);

export default router;
