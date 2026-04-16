import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB } from "./config/db";
import authRoutes from "./routes/auth";
import kycRoutes from "./routes/kyc";
import financialRoutes from "./routes/financial";
import loanRoutes from "./routes/loans";
import adminRoutes from "./routes/admin";

const app = express();

// Security headers
app.use((req, res, next) => {
  // Prevent clickjacking
  res.setHeader("X-Frame-Options", "DENY");
  // Prevent MIME type sniffing
  res.setHeader("X-Content-Type-Options", "nosniff");
  // Enable XSS protection
  res.setHeader("X-XSS-Protection", "1; mode=block");
  // Strict transport security (use in production with HTTPS)
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
});

app.use(cors());
app.use(express.json({ limit: "10mb" })); // Limit JSON payload size

app.get("/", (_req, res) => {
  res.send("CrediMate backend is running");
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/auth", authRoutes);
app.use("/kyc", kycRoutes);
app.use("/financial", financialRoutes);
app.use("/loans", loanRoutes);
app.use("/admin", adminRoutes);

const PORT = process.env.PORT || 4000;
const MONGO_URI = process.env.MONGO_URI || "";

(async () => {
  await connectDB(MONGO_URI);

  app.listen(PORT, () => {
    console.log(`API server running on http://localhost:${PORT}`);
  });
})();
