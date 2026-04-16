const express = require('express');
const cors = require('cors');
const multer = require('multer');
const axios = require('axios');
const crypto = require('crypto');
require('dotenv').config();

const app = express();
const upload = multer({ limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB

// Allow requests from the local frontend (Vite default: 5173)
// and fall back to common localhost URLs. You can tighten this later
// if you deploy to a specific domain.
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
}));
app.use(express.json());

// Test route
app.get('/test', (req, res) => {
  res.json({ message: 'Server is working' });
});

function hashBuffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function extractTextWithOcrSpace(buffer, mimeType) {
  const apiKey = process.env.OCRSPACE_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_OCRSPACE_API_KEY');
  }

  const base64 = buffer.toString('base64');
  const dataUrl = `data:${mimeType || 'application/octet-stream'};base64,${base64}`;

  const body = new URLSearchParams();
  body.append('apikey', apiKey);
  body.append('base64Image', dataUrl);
  body.append('language', 'eng');
  body.append('isTable', 'false');

  const res = await axios.post('https://api.ocr.space/parse/image', body.toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    timeout: 60000,
  });

  const data = res.data;
  if (!data || data.IsErroredOnProcessing) {
    console.error('[KYC] OCR.space error', data?.ErrorMessage, data?.ErrorDetails);
    throw new Error('OCRSPACE_ERROR');
  }

  const parsedResults = data.ParsedResults || [];
  if (!parsedResults.length) {
    throw new Error('OCRSPACE_NO_TEXT');
  }

  const text = parsedResults.map(r => r.ParsedText || '').join('\n');
  return text;
}

// ---------- Income document verification helpers (salary slips / tax returns / bank statements) ----------

function extractAmounts(text) {
  const amountRegex = /(₹|INR|RS\.?)?\s*([0-9]{1,3}(?:,[0-9]{2})*(?:\.[0-9]+)?)/g;
  const amounts = [];
  let match;
  while ((match = amountRegex.exec(text)) !== null) {
    const raw = match[2].replace(/,/g, '');
    const value = parseFloat(raw);
    if (!Number.isNaN(value) && value > 0) {
      amounts.push(value);
    }
  }
  return amounts;
}

function extractPAN(text) {
  const panRegex = /\b([A-Z]{5}[0-9]{4}[A-Z])\b/;
  const match = text.match(panRegex);
  return match ? match[1] : null;
}

function extractEmployeeName(text) {
  const upper = text.toUpperCase();
  // Look for patterns like "EMPLOYEE NAME:", "NAME:", "EMPLOYEE:", followed by name
  const namePatterns = [
    /(?:EMPLOYEE\s+)?NAME\s*[:\-]\s*([A-Z\s]{3,50})/i,
    /(?:NAME\s+OF\s+EMPLOYEE)\s*[:\-]\s*([A-Z\s]{3,50})/i,
    /(?:NAME)\s*[:\-]\s*([A-Z\s]{3,50})/i,
  ];
  
  for (const pattern of namePatterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const name = match[1].trim().split(/\s+/).slice(0, 3).join(' '); // Max 3 words
      if (name.length >= 3 && name.length <= 50) {
        return name;
      }
    }
  }
  return null;
}

function extractEmployerName(text) {
  const upper = text.toUpperCase();
  const employerPatterns = [
    /(?:EMPLOYER|COMPANY|ORGANIZATION)\s+NAME\s*[:\-]\s*([A-Z0-9\s&\.]{3,100})/i,
    /(?:EMPLOYER)\s*[:\-]\s*([A-Z0-9\s&\.]{3,100})/i,
  ];
  
  for (const pattern of employerPatterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const name = match[1].trim();
      if (name.length >= 3 && name.length <= 100) {
        return name;
      }
    }
  }
  return null;
}

function extractPeriod(text) {
  const upper = text.toUpperCase();
  // Look for month-year patterns
  const monthYearPattern = /(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC)[A-Z]*\s*[-/]?\s*(\d{4})/i;
  const match = text.match(monthYearPattern);
  if (match) {
    return `${match[1]} ${match[2]}`;
  }
  
  // Look for date ranges
  const dateRangePattern = /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\s*[-TO]\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i;
  const rangeMatch = text.match(dateRangePattern);
  if (rangeMatch) {
    return `${rangeMatch[1]} to ${rangeMatch[2]}`;
  }
  
  return null;
}

function extractSalaryComponents(text) {
  const upper = text.toUpperCase();
  const amounts = extractAmounts(text);
  const components = {};
  
  // Basic Pay
  const basicPatterns = [
    /BASIC(?:\s+PAY)?\s*[:\-]?\s*(?:₹|INR|RS\.?)?\s*([0-9,]+(?:\.\d{2})?)/i,
    /BASIC\s*[:\-]?\s*(?:₹|INR|RS\.?)?\s*([0-9,]+(?:\.\d{2})?)/i,
  ];
  for (const pattern of basicPatterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      components.basic_pay = parseFloat(match[1].replace(/,/g, ''));
      break;
    }
  }
  
  // Gross Salary
  const grossPatterns = [
    /GROSS(?:\s+SALARY)?\s*[:\-]?\s*(?:₹|INR|RS\.?)?\s*([0-9,]+(?:\.\d{2})?)/i,
    /TOTAL(?:\s+GROSS)?\s*[:\-]?\s*(?:₹|INR|RS\.?)?\s*([0-9,]+(?:\.\d{2})?)/i,
  ];
  for (const pattern of grossPatterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      components.gross_salary = parseFloat(match[1].replace(/,/g, ''));
      break;
    }
  }
  
  // Net Pay
  const netPatterns = [
    /NET(?:\s+PAY|SALARY)?\s*[:\-]?\s*(?:₹|INR|RS\.?)?\s*([0-9,]+(?:\.\d{2})?)/i,
    /TAKE\s+HOME\s*[:\-]?\s*(?:₹|INR|RS\.?)?\s*([0-9,]+(?:\.\d{2})?)/i,
  ];
  for (const pattern of netPatterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      components.net_pay = parseFloat(match[1].replace(/,/g, ''));
      break;
    }
  }
  
  return components;
}

function extractITRDetails(text) {
  const upper = text.toUpperCase();
  const details = {};
  
  // ITR Form Type (ITR-1, ITR-2, etc.)
  const itrFormPattern = /ITR[-\s]?(\d[A-Z]?)/i;
  const formMatch = text.match(itrFormPattern);
  if (formMatch) {
    details.itr_form = `ITR-${formMatch[1]}`;
  }
  
  // Assessment Year
  const ayPattern = /(?:ASSESSMENT\s+YEAR|A\.?Y\.?)\s*[:\-]?\s*(\d{4}[-/]?\d{2,4})/i;
  const ayMatch = text.match(ayPattern);
  if (ayMatch) {
    details.assessment_year = ayMatch[1].replace(/[-/]/g, '-');
  }
  
  // Financial Year
  const fyPattern = /(?:FINANCIAL\s+YEAR|F\.?Y\.?)\s*[:\-]?\s*(\d{4}[-/]?\d{2,4})/i;
  const fyMatch = text.match(fyPattern);
  if (fyMatch) {
    details.financial_year = fyMatch[1].replace(/[-/]/g, '-');
  }
  
  // Total Income
  const totalIncomePattern = /TOTAL\s+INCOME\s*[:\-]?\s*(?:₹|INR|RS\.?)?\s*([0-9,]+(?:\.\d{2})?)/i;
  const incomeMatch = text.match(totalIncomePattern);
  if (incomeMatch) {
    details.total_income = parseFloat(incomeMatch[1].replace(/,/g, ''));
  }
  
  return details;
}

function pickLikelySalaryAmount(amounts) {
  if (!amounts.length) return null;
  // Heuristic: choose a mid-to-upper value but ignore extremely small/large ones
  const filtered = amounts.filter(a => a >= 5000 && a <= 10000000);
  if (!filtered.length) return null;
  filtered.sort((a, b) => a - b);
  return filtered[Math.floor(filtered.length * 0.7)];
}

function computeIncomeScore({
  text,
  employerName,
  declaredIncome,
  expectedType, // 'salary_slip', 'tax_return', 'bank_statement', or null
}) {
  const upper = text.toUpperCase();
  const rules = [];
  let extractedData = {};

  // Extract PAN (required for both salary slips and tax returns)
  const pan = extractPAN(upper);
  extractedData.pan = pan;
  const hasPAN = !!pan;
  rules.push({ id: 'HAS_PAN', passed: hasPAN, weight: 0.25 });

  // R1: Tax Return specific keywords
  const taxReturnKeywords = [
    'INCOME TAX RETURN',
    'ITR',
    'ASSESSMENT YEAR',
    'FINANCIAL YEAR',
    'FORM ITR',
    'INCOME TAX DEPARTMENT',
    'TAXABLE INCOME',
    'TOTAL INCOME',
  ];
  const hasTaxKeywords = taxReturnKeywords.some(k => upper.includes(k));
  const itrDetails = extractITRDetails(text);
  if (Object.keys(itrDetails).length > 0) {
    extractedData = { ...extractedData, ...itrDetails };
  }
  rules.push({ id: 'TAX_RETURN_KEYWORDS', passed: hasTaxKeywords, weight: 0.2 });

  // R2: Salary slip specific keywords
  const salaryKeywords = [
    'PAY SLIP',
    'SALARY SLIP',
    'PAYSLIP',
    'BASIC PAY',
    'GROSS SALARY',
    'NET PAY',
    'TAKE HOME',
    'HRA',
    'EMPLOYEE NAME',
    'EMPLOYEE CODE',
    'PF NUMBER',
  ];
  const hasSalaryKeywords = salaryKeywords.some(k => upper.includes(k));
  const salaryComponents = extractSalaryComponents(text);
  if (Object.keys(salaryComponents).length > 0) {
    extractedData = { ...extractedData, ...salaryComponents };
  }
  rules.push({ id: 'SALARY_KEYWORDS', passed: hasSalaryKeywords, weight: 0.2 });

  // R3: Bank statement specific keywords
  const bankKeywords = [
    'ACCOUNT STATEMENT',
    'STATEMENT OF ACCOUNT',
    'BANK STATEMENT',
    'ACCOUNT NUMBER',
    'ACCOUNT NO',
    'CLOSING BALANCE',
    'OPENING BALANCE',
    'DEBIT',
    'CREDIT',
    'BALANCE',
  ];
  const hasBankKeywords = bankKeywords.some(k => upper.includes(k));
  rules.push({ id: 'BANK_KEYWORDS', passed: hasBankKeywords, weight: 0.15 });

  // R4: Extract employee name
  const employeeName = extractEmployeeName(text);
  extractedData.employee_name = employeeName;
  const hasEmployeeName = !!employeeName;
  rules.push({ id: 'HAS_EMPLOYEE_NAME', passed: hasEmployeeName, weight: 0.1 });

  // R5: Extract employer name
  const extractedEmployerName = extractEmployerName(text);
  extractedData.employer_name = extractedEmployerName;
  let employerMatches = true;
  if (employerName) {
    const normProvided = employerName.toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').trim();
    const normExtracted = extractedEmployerName ? extractedEmployerName.toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').trim() : '';
    employerMatches = normExtracted.length > 0 && (normExtracted.includes(normProvided) || normProvided.includes(normExtracted));
  }
  rules.push({ id: 'EMPLOYER_NAME_MATCH', passed: !employerName || employerMatches, weight: 0.1 });

  // R6: Extract period/date information
  const period = extractPeriod(text);
  extractedData.period = period;
  const hasPeriod = !!period;
  rules.push({ id: 'HAS_PERIOD', passed: hasPeriod, weight: 0.1 });

  // R7: Numeric amounts present
  const amounts = extractAmounts(upper);
  const hasAmounts = amounts.length > 0;
  rules.push({ id: 'AMOUNTS_PRESENT', passed: hasAmounts, weight: 0.1 });

  // R8: Income roughly matches declared income
  let detectedIncome = null;
  let incomeMatches = true;
  if (hasAmounts) {
    // Use gross salary or net pay if available, otherwise estimate
    if (salaryComponents.gross_salary) {
      detectedIncome = salaryComponents.gross_salary;
    } else if (salaryComponents.net_pay) {
      detectedIncome = salaryComponents.net_pay * 1.2; // Approximate gross
    } else if (itrDetails.total_income) {
      detectedIncome = itrDetails.total_income / 12; // Annual to monthly
    } else {
      detectedIncome = pickLikelySalaryAmount(amounts);
    }
  }
  extractedData.estimated_monthly_income = detectedIncome;

  if (declaredIncome && detectedIncome) {
    const ratio = detectedIncome / declaredIncome;
    incomeMatches = ratio >= 0.7 && ratio <= 1.3; // Tighter range for better accuracy
  }
  rules.push({ id: 'INCOME_MATCH', passed: !declaredIncome || incomeMatches, weight: 0.15 });

  // Generic negatives
  if (text.length < 300) {
    rules.push({ id: 'DOC_TOO_SHORT', passed: false, weight: -0.3 });
  }

  // Penalty: Document type mismatch
  if (expectedType) {
    let typeMatches = false;
    if (expectedType === 'tax_return' && hasTaxKeywords) typeMatches = true;
    else if (expectedType === 'salary_slip' && hasSalaryKeywords) typeMatches = true;
    else if (expectedType === 'bank_statement' && hasBankKeywords) typeMatches = true;
    
    if (!typeMatches && (hasTaxKeywords || hasSalaryKeywords || hasBankKeywords)) {
      rules.push({ id: 'DOC_TYPE_MISMATCH', passed: false, weight: -0.2 });
    }
  }

  // Score calculation
  let score = 0;
  for (const r of rules) {
    if (r.passed) score += r.weight;
    else if (r.weight < 0) score += r.weight; // penalties
  }

  // Clamp score between 0 and 1
  score = Math.max(0, Math.min(1, score));

  const passedRuleIds = rules.filter(r => r.passed).map(r => r.id);
  const failedRuleIds = rules.filter(r => !r.passed).map(r => r.id);

  // Determine document type
  let docType = 'unknown';
  if (hasTaxKeywords) docType = 'tax_return';
  else if (hasSalaryKeywords) docType = 'salary_slip';
  else if (hasBankKeywords) docType = 'bank_statement';

  // Stricter verification: Need PAN + document type keywords + period for verification
  let status = 'failed';
  const hasRequiredFields = hasPAN && docType !== 'unknown' && (hasPeriod || hasEmployeeName);
  if (score >= 0.75 && hasRequiredFields) {
    status = 'verified';
  } else if (score >= 0.5) {
    status = 'failed'; // Could be "needs_review" in future
  }

  const summaryParts = [];
  summaryParts.push(`Document type: ${docType}`);
  summaryParts.push(`Score: ${score.toFixed(2)}`);
  if (pan) summaryParts.push(`PAN: ${pan}`);
  if (detectedIncome) {
    summaryParts.push(`Estimated monthly income: ₹${detectedIncome.toLocaleString('en-IN')}`);
  }
  if (period) summaryParts.push(`Period: ${period}`);

  return {
    status,
    score,
    docType,
    detectedIncome,
    extractedData,
    rulesPassed: passedRuleIds,
    rulesFailed: failedRuleIds,
    summary: summaryParts.join(' | '),
  };
}

async function verifyIncomeDocument(buffer, mimeType, { employerName, declaredIncome, employmentType }) {
  const rawText = await extractTextWithOcrSpace(buffer, mimeType);
  const docHash = hashBuffer(buffer);
  
  // Determine expected document type based on employment type
  let expectedType = null;
  if (employmentType === 'employee' || employmentType === 'salaried') {
    expectedType = 'salary_slip';
  } else if (employmentType === 'businessman' || employmentType === 'self_employed') {
    expectedType = 'tax_return';
  }
  
  const result = computeIncomeScore({ 
    text: rawText, 
    employerName, 
    declaredIncome,
    expectedType 
  });

  // Build comprehensive extracted data
  const extractedData = {
    document_type: result.docType,
    ...result.extractedData, // Include all extracted fields (PAN, names, amounts, etc.)
    verification_score: result.score.toFixed(2),
    rules_passed: result.rulesPassed.join(','),
    rules_failed: result.rulesFailed.join(','),
  };

  // Determine reason code if verification failed
  let reasonCode = null;
  if (result.status === 'failed') {
    if (!result.extractedData.pan) {
      reasonCode = 'MISSING_PAN';
    } else if (result.docType === 'unknown') {
      reasonCode = 'INVALID_DOCUMENT_TYPE';
    } else if (result.score < 0.5) {
      reasonCode = 'LOW_CONFIDENCE_SCORE';
    } else {
      reasonCode = 'MISSING_REQUIRED_FIELDS';
    }
  }

  console.log(`[INCOME] Verification result:`, {
    docType: result.docType,
    status: result.status,
    score: result.score,
    hasPAN: !!result.extractedData.pan,
    docHash: docHash.substring(0, 8),
  });

  return {
    status: result.status,
    extractedData,
    notes: result.summary,
    docHash,
    reasonCode,
  };
}

// STRICT checker: only PAN or Aadhaar (image) with correct patterns + anchors
async function verifyIndianGovtIdFromImage(buffer, mimeType) {
  const rawText = await extractTextWithOcrSpace(buffer, mimeType);
  const fullText = rawText.toUpperCase();

  const docHash = hashBuffer(buffer);

  // --- PAN ---
  const panMatch = fullText.match(/\b([A-Z]{5}[0-9]{4}[A-Z])\b/);
  const hasPanAnchors =
    fullText.includes('INCOME TAX DEPARTMENT') ||
    fullText.includes('PERMANENT ACCOUNT NUMBER');

  if (panMatch && hasPanAnchors) {
    const pan = panMatch[1];
    console.log('[KYC] PAN detected', { docHash, pan });
    return {
      status: 'verified',
      extractedData: { id_type: 'PAN', id_number: pan },
      notes: 'Valid Indian PAN card detected via OCR',
      docHash,
      reasonCode: null,
    };
  }

  // --- Aadhaar image ---
  const aadhaarMatch = fullText.match(/\b(\d{4}\s?\d{4}\s?\d{4})\b/);
  const hasAadhaarAnchors =
    fullText.includes('AADHAAR') ||
    fullText.includes('UNIQUE IDENTIFICATION AUTHORITY OF INDIA') ||
    fullText.includes('UIDAI');

  if (aadhaarMatch && hasAadhaarAnchors) {
    const aadhaarRaw = aadhaarMatch[1].replace(/\s+/g, '');
    const aadhaarMasked = aadhaarRaw.replace(/^(\d{8})(\d{4})$/, 'XXXXXXXX$2');
    console.log('[KYC] Aadhaar image detected', { docHash });
    return {
      status: 'verified',
      extractedData: {
        id_type: 'AADHAAR_IMAGE',
        aadhaar_number_masked: aadhaarMasked,
      },
      notes: 'Aadhaar card image detected via OCR',
      docHash,
      reasonCode: null,
    };
  }

  // Not an Indian govt ID
  console.warn('[KYC] Non-Indian or invalid ID image', { docHash });
  return {
    status: 'failed',
    extractedData: null,
    notes: 'Document did not match valid Indian PAN/Aadhaar patterns',
    docHash,
    reasonCode: 'NOT_INDIAN_GOVT_ID',
  };
}

// Address proof checker: simple rental / lease agreement detection
async function verifyAddressProofFromImage(buffer, mimeType) {
  const rawText = await extractTextWithOcrSpace(buffer, mimeType);
  const fullText = rawText.toUpperCase();
  const docHash = hashBuffer(buffer);

  const isAgreement =
    fullText.includes('RENTAL AGREEMENT') ||
    fullText.includes('RENT AGREEMENT') ||
    fullText.includes('LEASE AGREEMENT') ||
    fullText.includes('TENANCY AGREEMENT');

  if (isAgreement) {
    console.log('[KYC] Rental / lease agreement detected (simple)', { docHash });
    return {
      status: 'verified',
      extractedData: {
        document_type: 'RENTAL_AGREEMENT',
        raw_preview: rawText.slice(0, 500),
      },
      notes: 'Rental / lease agreement detected and accepted as address proof (simple rule)',
      docHash,
      reasonCode: null,
    };
  }

  console.warn('[KYC] Address proof not recognized as rental agreement', { docHash });
  return {
    status: 'failed',
    extractedData: null,
    notes: 'Document did not contain rental / lease agreement wording',
    docHash,
    reasonCode: 'NOT_RENTAL_AGREEMENT',
  };
}

// POST /kyc/verify
app.post('/kyc/verify', upload.single('file'), async (req, res) => {
  console.log('[DEBUG] Received KYC verification request', { body: req.body, hasFile: !!req.file });
  try {
    const { document_type, user_id } = req.body;
    const file = req.file;

    if (!file) {
      console.warn('[KYC] Missing file', { user_id, document_type });
      return res.status(400).json({
        error_code: 'FILE_REQUIRED',
        message: 'File is required',
      });
    }
    if (!document_type || !user_id) {
      console.warn('[KYC] Missing fields', { hasFile: !!file });
      return res.status(400).json({
        error_code: 'BAD_REQUEST',
        message: 'document_type and user_id are required',
      });
    }

    let result;
    if (document_type === 'id_proof') {
      result = await verifyIndianGovtIdFromImage(file.buffer, file.mimetype);
    } else if (document_type === 'address_proof') {
      result = await verifyAddressProofFromImage(file.buffer, file.mimetype);
    } else {
      console.warn('[KYC] Unsupported document_type', { document_type });
      return res.status(400).json({
        error_code: 'UNSUPPORTED_DOCUMENT_TYPE',
        message: 'Only id_proof and address_proof are supported for verification',
      });
    }

    // User-level result (valid/invalid ID)
    return res.status(200).json({
      status: result.status, // 'verified' | 'failed'
      reason_code: result.reasonCode,
      extractedData: result.extractedData,
      notes: result.notes,
      docHash: result.docHash,
    });
  } catch (err) {
    console.error('[KYC] OCR/internal error', err);
    
    // More detailed error handling
    if (err.message === 'MISSING_OCRSPACE_API_KEY') {
      return res.status(500).json({
        error_code: 'MISSING_OCRSPACE_API_KEY',
        message: 'OCR service not configured properly',
      });
    }
    
    if (err.message === 'OCRSPACE_ERROR' || err.message === 'OCRSPACE_NO_TEXT') {
      return res.status(503).json({
        error_code: 'OCR_SERVICE_ERROR',
        message: 'OCR service encountered an error',
      });
    }
    
    return res.status(503).json({
      error_code: 'OCR_SERVICE_UNAVAILABLE',
      message: 'KYC verification service is temporarily unavailable',
    });
  }
});

// POST /income/verify - income documents (salary slips / bank statements)
app.post('/income/verify', upload.single('file'), async (req, res) => {
  console.log('[DEBUG] Received income verification request', { body: req.body, hasFile: !!req.file });
  try {
    const { user_id, employer_name, declared_income } = req.body;
    const file = req.file;

    if (!file) {
      console.warn('[INCOME] Missing file', { user_id });
      return res.status(400).json({
        error_code: 'FILE_REQUIRED',
        message: 'File is required',
      });
    }

    if (!user_id) {
      console.warn('[INCOME] Missing user_id', { hasFile: !!file });
      return res.status(400).json({
        error_code: 'BAD_REQUEST',
        message: 'user_id is required',
      });
    }

    const declaredIncomeNumber = declared_income ? Number(declared_income) : undefined;

    const result = await verifyIncomeDocument(file.buffer, file.mimetype, {
      employerName: employer_name,
      declaredIncome: declaredIncomeNumber && !Number.isNaN(declaredIncomeNumber)
        ? declaredIncomeNumber
        : undefined,
      employmentType: req.body.employment_type || null, // 'employee', 'businessman', 'self_employed', etc.
    });

    return res.status(200).json({
      status: result.status, // 'verified' | 'failed'
      reason_code: result.reasonCode,
      extractedData: result.extractedData,
      notes: result.notes,
      docHash: result.docHash,
    });
  } catch (err) {
    console.error('[INCOME] Verification error', err);
    
    // More detailed error handling
    if (err.message === 'MISSING_OCRSPACE_API_KEY') {
      return res.status(500).json({
        error_code: 'MISSING_OCRSPACE_API_KEY',
        message: 'OCR service not configured properly',
      });
    }
    
    if (err.message === 'OCRSPACE_ERROR' || err.message === 'OCRSPACE_NO_TEXT') {
      return res.status(503).json({
        error_code: 'OCR_SERVICE_ERROR',
        message: 'OCR service encountered an error',
      });
    }
    
    return res.status(503).json({
      error_code: 'INCOME_SERVICE_UNAVAILABLE',
      message: 'Income verification service is temporarily unavailable',
    });
  }
});

const PORT = process.env.PORT || 4000;
const { execSync } = require('child_process');

// Function to check and free port if needed (macOS/Linux only)
function checkAndFreePort(port) {
  // Skip on Windows or if explicitly disabled
  if (process.platform === 'win32' || process.env.AUTO_FREE_PORT === 'false') {
    return;
  }

  try {
    // Check if port is in use (lsof is available on macOS/Linux)
    const checkPort = execSync(`lsof -ti:${port} 2>/dev/null`, { 
      encoding: 'utf8', 
      stdio: 'pipe',
      timeout: 2000
    }).trim();
    
    if (checkPort) {
      const pids = checkPort.split('\n').filter(pid => pid.trim());
      console.log(`⚠️  Port ${port} is in use by process(es): ${pids.join(', ')}`);
      console.log(`🔄 Attempting to free port ${port}...`);
      
      // Kill processes using the port
      try {
        execSync(`kill -9 ${pids.join(' ')} 2>/dev/null`, { 
          stdio: 'pipe',
          timeout: 2000
        });
        // Small delay to ensure port is freed
        const startTime = Date.now();
        while (Date.now() - startTime < 500) {
          // Busy wait to ensure port is freed
        }
        console.log(`✅ Port ${port} should now be free.`);
      } catch (killError) {
        // Ignore errors - process might have already terminated
        console.log(`   (Process may have already terminated)`);
      }
    }
  } catch (error) {
    // Port is not in use (which is good) or lsof not available
    // lsof returns non-zero exit code when no process is found
  }
}

// Auto-free port before starting (only if AUTO_FREE_PORT is not 'false')
if (process.env.AUTO_FREE_PORT !== 'false') {
  checkAndFreePort(PORT);
}

// Function to start server with retry logic
function startServer() {
  const server = app.listen(PORT, () => {
    console.log(`✅ KYC backend listening on http://localhost:${PORT}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error('\n❌ ERROR: Port', PORT, 'is still in use after cleanup attempt!\n');
      console.log('Try one of these solutions:');
      console.log('\n  1. Use the safe start script:');
      console.log('     ./start.sh\n');
      console.log('  2. Kill processes manually:');
      console.log('     lsof -ti:' + PORT + ' | xargs kill -9\n');
      console.log('  3. Use a different port:');
      console.log('     PORT=4001 node server.js\n');
      console.log('  4. Disable auto-free (if you want to keep other server):');
      console.log('     AUTO_FREE_PORT=false node server.js\n');
      process.exit(1);
    } else {
      console.error('Server error:', err);
      process.exit(1);
    }
  });

  // Handle graceful shutdown
  const gracefulShutdown = (signal) => {
    console.log(`\n${signal} received, shutting down gracefully...`);
    server.close(() => {
      console.log('✅ Server closed');
      process.exit(0);
    });
    
    // Force close after 10 seconds
    setTimeout(() => {
      console.error('⚠️  Forced shutdown after timeout');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  // Handle uncaught exceptions
  process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
    gracefulShutdown('uncaughtException');
  });

  process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
    gracefulShutdown('unhandledRejection');
  });
}

// Start the server
startServer();
