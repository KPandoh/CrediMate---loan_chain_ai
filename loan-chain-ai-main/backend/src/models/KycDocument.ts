import mongoose, { Schema, Document } from "mongoose";

export type KycStatus = "pending" | "verified" | "failed";

export interface IKycDocument extends Document {
  userId: mongoose.Types.ObjectId;
  documentType: string; // aadhar | pan | driving_license | income_proof | address_proof
  ipfsCid?: string;
  fileName: string;
  extractedData?: Record<string, unknown>;
  verificationStatus: KycStatus;
  verificationNotes?: string;
  onChainHash?: string;
  verificationTxHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

const KycDocumentSchema = new Schema<IKycDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    documentType: { type: String, required: true },
    ipfsCid: { type: String },
    fileName: { type: String, required: true },
    extractedData: { type: Schema.Types.Mixed },
    verificationStatus: {
      type: String,
      enum: ["pending", "verified", "failed"],
      default: "pending",
    },
    verificationNotes: { type: String },
    onChainHash: { type: String },
    verificationTxHash: { type: String },
  },
  { timestamps: true }
);

export const KycDocument = mongoose.model<IKycDocument>("KycDocument", KycDocumentSchema);
