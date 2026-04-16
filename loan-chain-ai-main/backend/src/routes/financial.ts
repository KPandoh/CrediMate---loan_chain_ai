import { Router } from "express";
import { auth, AuthRequest } from "../middleware/auth";
import { FinancialProfile } from "../models/FinancialProfile";

const router = Router();

router.get("/me", auth("user"), async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const profile = await FinancialProfile.findOne({ userId: req.user.userId });
    return res.json(profile);
  } catch (err) {
    console.error("Financial get error", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/me", auth("user"), async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });

    const {
      employmentType,
      employerName,
      annualIncome,
      existingLoans,
      monthlyExpenses,
      bankName,
      accountNumberMasked,
    } = req.body;

    if (!employmentType || !annualIncome || monthlyExpenses == null) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const profile = await FinancialProfile.findOneAndUpdate(
      { userId: req.user.userId },
      {
        employmentType,
        employerName,
        annualIncome,
        existingLoans: existingLoans ?? 0,
        monthlyExpenses,
        bankName,
        accountNumberMasked,
      },
      { upsert: true, new: true }
    );

    return res.json(profile);
  } catch (err) {
    console.error("Financial save error", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
