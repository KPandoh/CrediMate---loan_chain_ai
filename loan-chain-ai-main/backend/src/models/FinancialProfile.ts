import mongoose, { Schema, Document } from "mongoose";

export interface IFinancialProfile extends Document {
  userId: mongoose.Types.ObjectId;
  employmentType: "salaried" | "self_employed";
  employerName?: string;
  annualIncome: number;
  existingLoans: number;
  monthlyExpenses: number;
  bankName?: string;
  accountNumberMasked?: string;
  createdAt: Date;
  updatedAt: Date;
}

const FinancialProfileSchema = new Schema<IFinancialProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    employmentType: { type: String, enum: ["salaried", "self_employed"], required: true },
    employerName: { type: String },
    annualIncome: { type: Number, required: true },
    existingLoans: { type: Number, required: true, default: 0 },
    monthlyExpenses: { type: Number, required: true },
    bankName: { type: String },
    accountNumberMasked: { type: String },
  },
  { timestamps: true }
);

export const FinancialProfile = mongoose.model<IFinancialProfile>(
  "FinancialProfile",
  FinancialProfileSchema
);
