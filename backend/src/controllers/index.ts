import type { Request, Response } from "express";

export default class IndexController {
  public static async getHealth(req: Request, res: Response) {
    res.json({ status: "ok" });
  }
}
