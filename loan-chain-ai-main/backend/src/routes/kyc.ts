import { Router } from "express";
import multer from "multer";
import { auth, AuthRequest } from "../middleware/auth";
import { KycDocument } from "../models/KycDocument";
import { extractTextFromImage } from "../services/ocr";
import { verifyIndianGovtKyc } from "../services/kycVerification";
import { validateFile, sanitizeForLogging } from "../services/fileSecurity";
import { uploadRateLimit } from "../middleware/rateLimit";
import { auditLog } from "../middleware/auditLog";

const router = Router();
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  },
});

// Upload a KYC document with OCR + strong verification
router.post(
  "/upload",
  auth("user"),
  uploadRateLimit,
  upload.single("file"),
  auditLog("UPLOAD_DOCUMENT", "kyc"),
  async (req: AuthRequest, res) => {
    try {
      if (!req.user) return res.status(401).json({ message: "Unauthorized" });

      const { documentType } = req.body as { documentType?: string };
      if (!documentType || !req.file) {
        return res.status(400).json({ message: "documentType and file are required" });
      }

      // Validate file security
      const validation = validateFile(req.file);
      if (!validation.valid) {
        return res.status(400).json({ message: validation.error });
      }

      const allowedTypes = ["aadhar", "pan", "driving_license", "income_proof", "address_proof"];
      if (!allowedTypes.includes(documentType)) {
        return res.status(400).json({ message: "Unsupported documentType" });
      }

      // OCR extraction
      const ocrText = await extractTextFromImage(req.file.buffer);

      // Strong KYC verification based on OCR text
      const verification = verifyIndianGovtKyc(documentType, ocrText);

      // Store only minimal extracted data, not full OCR text
      const extractedData = {
        fileSize: req.file.size,
        originalName: req.file.originalname,
        // Don't store full OCR text - only parsed fields
        parsedIdNumber: verification.idNumber || null,
        parsedName: verification.name || null,
      };

      const doc = await KycDocument.create({
        userId: req.user.userId,
        documentType,
        fileName: req.file.originalname,
        extractedData,
        verificationStatus: verification.isValid ? "verified" : "failed",
        verificationNotes: verification.reason,
      });

      // Clear file buffer from memory immediately after processing
      req.file.buffer.fill(0);

      // Return document without sensitive data
      const safeDoc = doc.toObject();
      return res.status(201).json(safeDoc);
    } catch (err) {
      // Log sanitized error (no sensitive data)
      const sanitizedError = sanitizeForLogging(err);
      console.error("KYC upload error", sanitizedError);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

// List current user's KYC documents
router.get("/mine", auth("user"), auditLog("LIST_DOCUMENTS", "kyc"), async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const docs = await KycDocument.find({ userId: req.user.userId })
      .select("-extractedData.ocrPreview") // Exclude OCR preview from response
      .sort({ createdAt: -1 })
      .lean();
    
    // Sanitize any remaining sensitive data
    const safeDocs = docs.map((doc) => sanitizeForLogging(doc));
    return res.json(safeDocs);
  } catch (err) {
    const sanitizedError = sanitizeForLogging(err);
    console.error("KYC list error", sanitizedError);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// Delete a KYC document
router.delete("/:id", auth("user"), auditLog("DELETE_DOCUMENT", "kyc"), async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    
    const { id } = req.params;
    
    // Find the document and ensure it belongs to the user
    const doc = await KycDocument.findOne({ _id: id, userId: req.user.userId });
    
    if (!doc) {
      return res.status(404).json({ message: "Document not found or unauthorized" });
    }
    
    // Delete the document using the model's deleteOne method
    await KycDocument.deleteOne({ _id: id });
    
    return res.json({ message: "Document deleted successfully" });
  } catch (err) {
    const sanitizedError = sanitizeForLogging(err);
    console.error("KYC delete error", sanitizedError);
    return res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
