import fs from 'fs/promises';
import { extractText as extractPdf } from 'unpdf';
import WordExtractor from 'word-extractor';

// First bytes of each file type. This catches files which only have a fake extension.
const signatures = {
  '.pdf': '25504446',
  '.docx': '504b0304',
  '.doc': 'd0cf11e0',
};

// Read a PDF, DOC or DOCX file and return its plain text
export async function extractText(filePath, extension) {
  const buffer = await fs.readFile(filePath);

  if (buffer.subarray(0, 4).toString('hex') !== signatures[extension]) {
    throw new Error('File content does not match its extension');
  }

  // PDF files
  if (extension === '.pdf') {
    const { text } = await extractPdf(new Uint8Array(buffer), { mergePages: true });
    return text.trim();
  }

  // word-extractor can read both .doc and .docx
  const document = await new WordExtractor().extract(buffer);
  return document.getBody().trim();
}
