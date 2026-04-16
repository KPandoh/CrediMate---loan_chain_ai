import mongoose, { Schema, Document } from "mongoose";

export type ApplicationDecision =
  | "pending"
  | "under_review"
  | "approved"
  | "rejected"
  | "modified_offer";

export interface ILoanApplication extends Document {
  userId: mongoose.Types.ObjectId;
  requestedAmount: number;
  loanPurpose: string;
  loanTenureMonths: number;
  creditScore?: number;
  riskScore?: number;
  eligibleAmount?: number;
  interestRate?: number;
  emiAmount?: number;
  decision: ApplicationDecision;
  decisionNotes?: string;
  decisionOnChainHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

const LoanApplicationSchema = new Schema<ILoanApplication>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    requestedAmount: { type: Number, required: true },
    loanPurpose: { type: String, required: true },
    loanTenureMonths: { type: Number, required: true },
    creditScore: { type: Number },
    riskScore: { type: Number },
    eligibleAmount: { type: Number },
    interestRate: { type: Number },
    emiAmount: { type: Number },
    decision: {
      type: String,
      enum: ["pending", "under_review", "approved", "rejected", "modified_offer"],
      default: "pending",
    },
    decisionNotes: { type: String },
    decisionOnChainHash: { type: String },
  },
  { timestamps: true }
);

export interface ILoanRepayment extends Document {
  loanApplicationId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  installmentNumber: number;
  dueDate: Date;
  amount: number;
  principalAmount?: number;
  interestAmount?: number;
  status: "due" | "paid" | "overdue";
  paidDate?: Date;
  paidAmount?: number;
  createdAt: Date;
}

const LoanRepaymentSchema = new Schema<ILoanRepayment>(
  {
    loanApplicationId: { type: Schema.Types.ObjectId, ref: "LoanApplication", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    installmentNumber: { type: Number, required: true },
    dueDate: { type: Date, required: true },
    amount: { type: Number, required: true },
    principalAmount: { type: Number },
    interestAmount: { type: Number },
    status: { type: String, enum: ["due", "paid", "overdue"], default: "due" },
    paidDate: { type: Date },
    paidAmount: { type: Number },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const LoanApplication = mongoose.model<ILoanApplication>(
  "LoanApplication",
  LoanApplicationSchema
);

export const LoanRepayment = mongoose.model<ILoanRepayment>(
  "LoanRepayment",
  LoanRepaymentSchema
);
