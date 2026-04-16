import { Router } from "express";
import { auth, AuthRequest } from "../middleware/auth";
import { LoanApplication, LoanRepayment } from "../models/Loan";
import { FinancialProfile } from "../models/FinancialProfile";
import { KycDocument } from "../models/KycDocument";

const router = Router();

// Scorecard-style credit scoring inspired by real-world bank practices.
// This is NOT a replica of any bureau model (CIBIL/FICO/etc.), but it
// mirrors their structure: base score + factor sub-scores.
function computeScores(args: {
  annualIncome: number;      // gross annual income
  existingLoans: number;     // total annual EMI/loan obligations (approx)
  monthlyExpenses: number;   // self-reported non-EMI monthly expenses
  kycVerifiedRatio: number;  // 0–1, fraction of key KYC docs verified
}) {
  const { annualIncome, existingLoans, monthlyExpenses, kycVerifiedRatio } = args;

  const safeAnnualIncome = Math.max(annualIncome, 1);
  const monthlyIncome = safeAnnualIncome / 12;

  // ----- Factor 1: Affordability / Debt-to-Income (0–150) -----
  // Approximate total monthly obligations = existingLoans/12 + monthlyExpenses
  const monthlyDebtAndExpenses = existingLoans / 12 + monthlyExpenses;
  const affordabilityRatio = monthlyDebtAndExpenses / monthlyIncome; // higher is worse

  let incomeFactor = 0; // 0–150
  if (affordabilityRatio <= 0.3) {
    incomeFactor = 150; // very comfortable
  } else if (affordabilityRatio <= 0.5) {
    incomeFactor = 120; // good
  } else if (affordabilityRatio <= 0.7) {
    incomeFactor = 80; // stretched
  } else {
    incomeFactor = 40; // high strain
  }

  // ----- Factor 2: Documentation / KYC robustness (0–100) -----
  // If all three core docs (ID, address, income) are verified, ratio should be 1.0.
  const docFactor = Math.round(kycVerifiedRatio * 100); // 0–100

  // ----- Factor 3: Existing debt load vs income (0–100) -----
  // Treat existingLoans as annual EMI outgo and compare to income.
  const debtToIncome = existingLoans / safeAnnualIncome; // higher is worse
  let debtFactor = 0; // 0–100
  if (debtToIncome <= 0.2) {
    debtFactor = 100; // light debt
  } else if (debtToIncome <= 0.4) {
    debtFactor = 70; // moderate
  } else if (debtToIncome <= 0.6) {
    debtFactor = 40; // heavy
  } else {
    debtFactor = 10; // very heavy
  }

  // Base score similar to bureau scores (e.g. 300–900 range)
  const baseScore = 300;
  let creditScore = baseScore + incomeFactor + docFactor + debtFactor; // theoretical max 300+150+100+100 = 650

  // Clamp to 300–900 to match familiar credit score ranges
  creditScore = Math.max(300, Math.min(900, Math.round(creditScore)));

  // Convert to a risk score between 0.05 and 0.95 for downstream pricing logic.
  // Higher creditScore => lower risk.
  const normalized = (creditScore - 300) / 600; // 0–1
  let riskScore = 1 - normalized; // 1 is highest risk, 0 is lowest
  riskScore = Math.max(0.05, Math.min(0.95, parseFloat(riskScore.toFixed(3))));

  return { creditScore, riskScore };
}

router.post("/apply", auth("user"), async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const { requestedAmount, loanPurpose, loanTenureMonths } = req.body;
    if (!requestedAmount || !loanPurpose || !loanTenureMonths) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const profile = await FinancialProfile.findOne({ userId: req.user.userId });
    if (!profile) {
      return res.status(400).json({ message: "Complete financial profile first" });
    }

    const docs = await KycDocument.find({ userId: req.user.userId });
    const verifiedCount = docs.filter((d) => d.verificationStatus === "verified").length;
    const required = 3; // id, address, income
    const kycVerifiedRatio = Math.min(1, verifiedCount / required);
    if (kycVerifiedRatio < 0.67) {
      return res.status(400).json({ message: "Upload and verify KYC documents first" });
    }

    const { creditScore, riskScore } = computeScores({
      annualIncome: profile.annualIncome,
      existingLoans: profile.existingLoans,
      monthlyExpenses: profile.monthlyExpenses,
      kycVerifiedRatio,
    });

    // Decision logic – reject bad, modify medium, approve good
    const dti = requestedAmount / Math.max(profile.annualIncome, 1);
    let decision: "approved" | "rejected" | "modified_offer" = "approved";
    let eligibleAmount = requestedAmount;
    let decisionNotes = "";

    // Hard reject: very bad credit, very high risk, or DTI too high
    if (creditScore < 600 || riskScore > 0.8 || dti > 0.55) {
      decision = "rejected";
      eligibleAmount = 0;
      decisionNotes = "Rejected: poor credit profile or debt-to-income too high";
    }
    // Medium band: give smaller loan at higher interest
    else if (creditScore < 750 || riskScore > 0.5 || dti > 0.4) {
      decision = "modified_offer";
      // Cap amount to 40% of annual income and never more than requested
      eligibleAmount = Math.round(Math.min(requestedAmount, profile.annualIncome * 0.4));
      decisionNotes = "Modified offer: medium credit profile, reduced amount and higher rate";
    }

    // Interest rate buckets based on credit score segment
    let interestRate: number | null = null;
    if (decision !== "rejected") {
      if (creditScore >= 800) {
        // Excellent credit – best rate
        interestRate = 10 + riskScore * 2; // roughly 10–12%
      } else if (creditScore >= 700) {
        // Good credit – normal rate
        interestRate = 12 + riskScore * 4; // roughly 12–16%
      } else {
        // Just acceptable credit – expensive rate
        interestRate = 15 + riskScore * 5; // roughly 15–20%
      }
    }

    const tenureMonths = loanTenureMonths;
    let emiAmount: number | undefined;
    if (decision !== "rejected" && interestRate != null) {
      const r = interestRate / (12 * 100);
      const n = tenureMonths;
      const P = eligibleAmount;
      const emi = (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
      emiAmount = Math.round(emi);
    }

    const app = await LoanApplication.create({
      userId: req.user.userId,
      requestedAmount,
      loanPurpose,
      loanTenureMonths,
      creditScore,
      riskScore,
      eligibleAmount: decision === "rejected" ? 0 : eligibleAmount,
      interestRate: interestRate ?? undefined,
      emiAmount,
      decision,
      decisionNotes,
    });

    // Simple repayment schedule (only for approved/modified)
    if (decision !== "rejected" && emiAmount && interestRate != null) {
      const start = new Date();
      for (let i = 1; i <= tenureMonths; i++) {
        const due = new Date(start);
        due.setMonth(due.getMonth() + i);
        await LoanRepayment.create({
          loanApplicationId: app._id,
          userId: req.user.userId,
          installmentNumber: i,
          dueDate: due,
          amount: emiAmount,
        });
      }
    }

    return res.status(201).json(app);
  } catch (err) {
    console.error("Loan apply error", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/mine", auth("user"), async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const apps = await LoanApplication.find({ userId: req.user.userId }).sort({ createdAt: -1 });
    return res.json(apps);
  } catch (err) {
    console.error("Loan list error", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/:id", auth("user"), async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const app = await LoanApplication.findOne({ _id: req.params.id, userId: req.user.userId });
    if (!app) return res.status(404).json({ message: "Application not found" });

    const repayments = await LoanRepayment.find({ loanApplicationId: app._id }).sort({ installmentNumber: 1 });
    return res.json({ application: app, repayments });
  } catch (err) {
    console.error("Loan detail error", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
