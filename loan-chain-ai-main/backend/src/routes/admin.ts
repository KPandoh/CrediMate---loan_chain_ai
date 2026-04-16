import { Router } from "express";
import { auth, AuthRequest } from "../middleware/auth";
import { LoanApplication } from "../models/Loan";
import { User } from "../models/User";

const router = Router();

// List all users (admin only)
router.get("/users", auth("admin"), async (_req: AuthRequest, res) => {
  try {
    const users = await User.find().select("-passwordHash").sort({ createdAt: -1 }).lean();
    return res.json(users);
  } catch (err) {
    console.error("Admin list users error", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// Delete a user (admin only)
router.delete("/users/:id", auth("admin"), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const user = await User.findByIdAndDelete(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    return res.json({ message: "User deleted", id });
  } catch (err) {
    console.error("Admin delete user error", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// Get all applications with basic user info
router.get("/applications", auth("admin"), async (req: AuthRequest, res) => {
  try {
    const apps = await LoanApplication.find().sort({ createdAt: -1 }).lean();
    const userIds = Array.from(new Set(apps.map((a) => a.userId.toString())));
    const users = await User.find({ _id: { $in: userIds } }).lean();
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    const result = apps.map((a) => ({
      ...a,
      user: userMap.get(a.userId.toString()) || null,
    }));

    return res.json(result);
  } catch (err) {
    console.error("Admin list apps error", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// Update decision for an application
router.patch("/applications/:id", auth("admin"), async (req: AuthRequest, res) => {
  try {
    const { decision, decisionNotes } = req.body;
    if (!decision) return res.status(400).json({ message: "decision is required" });

    const app = await LoanApplication.findByIdAndUpdate(
      req.params.id,
      { decision, decisionNotes },
      { new: true }
    );

    if (!app) return res.status(404).json({ message: "Application not found" });
    return res.json(app);
  } catch (err) {
    console.error("Admin update app error", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
