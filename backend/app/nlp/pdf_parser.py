from __future__ import annotations

import io
import logging

from pypdf import PdfReader
from pypdf.errors import DependencyError, FileNotDecryptedError, PdfReadError

logger = logging.getLogger("synaptix.pdf")

MAX_PDF_BYTES = 15 * 1024 * 1024  # 15 MB
PDF_READ_CHUNK_BYTES = 64 * 1024  # 64 KB incremental read chunk
MAX_PDF_PAGES = 100
MAX_EXTRACTED_CHARS = 50_000


class PdfExtractionError(Exception):
    """Domain error raised when a PDF cannot be read or contains no usable text."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def extract_text_from_pdf_bytes(raw_bytes: bytes) -> str:
    """Extract plain text from PDF bytes using pypdf with bounded limits and sanitized errors."""
    if not raw_bytes:
        raise PdfExtractionError("Uploaded PDF file is empty.", status_code=400)

    if len(raw_bytes) > MAX_PDF_BYTES:
        raise PdfExtractionError(
            "PDF file exceeds the 15 MB size limit.", status_code=413
        )

    if not raw_bytes.lstrip().startswith(b"%PDF-"):
        raise PdfExtractionError(
            "File does not appear to be a valid PDF document.", status_code=400
        )

    try:
        reader = PdfReader(io.BytesIO(raw_bytes))
    except PdfReadError:
        logger.warning("Rejected invalid or corrupted PDF upload", exc_info=True)
        raise PdfExtractionError(
            "Invalid or corrupted PDF file.", status_code=400
        ) from None
    except Exception:
        logger.warning("Unexpected error opening PDF upload", exc_info=True)
        raise PdfExtractionError(
            "Unable to read PDF file.", status_code=400
        ) from None

    if reader.is_encrypted:
        try:
            decrypted = reader.decrypt("")
        except (DependencyError, PdfReadError, ValueError):
            logger.warning("Failed to decrypt uploaded PDF", exc_info=True)
            raise PdfExtractionError(
                "Encrypted PDF files are not supported. Please upload an unlocked PDF.",
                status_code=422,
            ) from None
        if not decrypted:
            raise PdfExtractionError(
                "This PDF is password-protected. Please upload an unlocked PDF.",
                status_code=422,
            )

    try:
        total_pages = len(reader.pages)
    except (FileNotDecryptedError, DependencyError):
        logger.warning("Encrypted PDF rejected during page enumeration", exc_info=True)
        raise PdfExtractionError(
            "This PDF is encrypted and cannot be extracted without a password.",
            status_code=422,
        ) from None
    except (PdfReadError, ValueError, RuntimeError):
        logger.warning("Corrupted PDF rejected during page enumeration", exc_info=True)
        raise PdfExtractionError(
            "Failed to inspect PDF page structure.", status_code=400
        ) from None

    if total_pages > MAX_PDF_PAGES:
        raise PdfExtractionError(
            f"PDF exceeds the maximum supported page limit of {MAX_PDF_PAGES} pages.",
            status_code=413,
        )

    page_texts: list[str] = []
    accumulated_chars = 0
    try:
        for page in reader.pages:
            remaining = MAX_EXTRACTED_CHARS - accumulated_chars
            if remaining <= 0:
                break
            extracted = (page.extract_text() or "").strip()
            if extracted:
                if len(extracted) > remaining:
                    extracted = extracted[:remaining]
                page_texts.append(extracted)
                accumulated_chars += len(extracted) + 2
                if accumulated_chars >= MAX_EXTRACTED_CHARS:
                    break
    except (FileNotDecryptedError, DependencyError):
        logger.warning("Encrypted PDF rejected during text extraction", exc_info=True)
        raise PdfExtractionError(
            "This PDF is encrypted and cannot be extracted without a password.",
            status_code=422,
        ) from None
    except (PdfReadError, ValueError, RuntimeError):
        logger.warning("PDF page text extraction failed", exc_info=True)
        raise PdfExtractionError(
            "Failed to extract text from PDF pages.", status_code=400
        ) from None

    combined = "\n\n".join(page_texts).strip()
    if not combined:
        raise PdfExtractionError(
            "No extractable text was found in this PDF. Image-only or blank PDFs are not supported.",
            status_code=422,
        )

    return combined[:MAX_EXTRACTED_CHARS]
