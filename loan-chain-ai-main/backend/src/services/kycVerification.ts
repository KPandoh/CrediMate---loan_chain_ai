const AADHAAR_REGEX = /(\d{4}\s?\d{4}\s?\d{4})/;
const PAN_REGEX = /[A-Z]{5}[0-9]{4}[A-Z]/;

export interface KycVerificationResult {
  isValid: boolean;
  reason: string;
  idNumber?: string;
  name?: string;
}

export function verifyIndianGovtKyc(documentType: string, rawText: string): KycVerificationResult {
  const text = rawText.toUpperCase().replace(/\s+/g, " ");

  if (!rawText || rawText.trim().length < 30) {
    return { isValid: false, reason: "OCR text too short or unreadable" };
  }

  switch (documentType) {
    case "aadhar":
      return verifyAadhaar(text);
    case "pan":
      return verifyPan(text);
    case "driving_license":
      return verifyDrivingLicense(text);
    case "income_proof":
      return verifyIncomeProof(text);
    case "address_proof":
      return verifyAddressProof(text);
    default:
      return { isValid: false, reason: "Unsupported document type" };
  }
}

function verifyAadhaar(text: string): KycVerificationResult {
  const hasGovKeywords =
    text.includes("UNIQUE IDENTIFICATION AUTHORITY") ||
    text.includes("GOVERNMENT OF INDIA") ||
    text.includes("AADHAAR");

  const match = text.match(AADHAAR_REGEX);
  if (!hasGovKeywords || !match) {
    return { isValid: false, reason: "Not a valid Aadhaar card" };
  }

  return {
    isValid: true,
    reason: "Valid Aadhaar (pattern and govt keywords detected)",
    idNumber: match[1].replace(/\s+/g, ""),
  };
}

function verifyPan(text: string): KycVerificationResult {
  const hasGovKeywords =
    text.includes("PERMANENT ACCOUNT NUMBER") ||
    text.includes("INCOME TAX DEPARTMENT");

  const match = text.match(PAN_REGEX);
  if (!hasGovKeywords || !match) {
    return { isValid: false, reason: "Not a valid PAN card" };
  }

  return {
    isValid: true,
    reason: "Valid PAN (pattern and govt keywords detected)",
    idNumber: match[0],
  };
}

function verifyDrivingLicense(text: string): KycVerificationResult {
  const hasKeywords = text.includes("DRIVING LICENCE") || text.includes("DRIVING LICENSE");
  const looksOfficial = text.includes("GOVERNMENT OF") || text.includes("TRANSPORT DEPARTMENT");

  if (!hasKeywords || !looksOfficial) {
    return { isValid: false, reason: "Not a valid Indian driving licence" };
  }

  return {
    isValid: true,
    reason: "Valid driving licence (keywords detected)",
  };
}

function verifyIncomeProof(text: string): KycVerificationResult {
  const hasKeywords =
    text.includes("FORM 16") ||
    text.includes("SALARY SLIP") ||
    text.includes("PAY SLIP") ||
    text.includes("INCOME TAX RETURN");

  if (!hasKeywords) {
    return { isValid: false, reason: "Not a valid income proof document" };
  }

  return {
    isValid: true,
    reason: "Valid income proof (keywords detected)",
  };
}

function verifyAddressProof(text: string): KycVerificationResult {
  const hasKeywords =
    text.includes("PASSPORT") ||
    text.includes("VOTER ID") ||
    text.includes("ELECTOR PHOTO IDENTITY") ||
    text.includes("ELECTRICITY BILL") ||
    text.includes("TELEPHONE BILL") ||
    text.includes("AADHAAR");

  if (!hasKeywords) {
    return { isValid: false, reason: "Not a recognized address proof" };
  }

  return {
    isValid: true,
    reason: "Valid address proof (keywords detected)",
  };
}