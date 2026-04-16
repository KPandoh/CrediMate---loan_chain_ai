import tesseract from "node-tesseract-ocr";

const config = {
  lang: "eng",
  oem: 1,
  psm: 3,
};

export async function extractTextFromImage(buffer: Buffer): Promise<string> {
  try {
    const text = await tesseract.recognize(buffer, config as any);
    return text || "";
  } catch (err) {
    console.error("OCR error", err);
    return "";
  }
}