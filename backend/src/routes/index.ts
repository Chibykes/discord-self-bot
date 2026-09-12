import { Router } from "express";
import IndexController from "../controllers/index.js";

const router = Router();

router.get("/health", IndexController.getHealth);

export default router;
