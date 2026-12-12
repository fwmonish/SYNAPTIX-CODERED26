from __future__ import annotations

import io

from pypdf import PdfReader
from pypdf.errors import DependencyError, FileNotDecryptedError, PdfReadError

MAX_PDF_BYTES = 15 * 1024 * 1024  # 15 MB
MAX_EXTRACTED_CHARS = 50_000


class PdfExtractionError(Exception):
    """Domain error raised when a PDF cannot be read or contains no usable text."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def extract_text_from_pdf_bytes(raw_bytes: bytes) -> str:
    """Extract plain text from PDF bytes using pypdf with clear error handling."""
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
    except PdfReadError as exc:
        raise PdfExtractionError(
            f"Invalid or corrupted PDF file: {exc}", status_code=400
        ) from exc
    except Exception as exc:
        raise PdfExtractionError(
            f"Unable to read PDF file: {exc}", status_code=400
        ) from exc

    if reader.is_encrypted:
        try:
            decrypted = reader.decrypt("")
        except (DependencyError, PdfReadError, ValueError) as exc:
            raise PdfExtractionError(
                "Encrypted PDF files are not supported. Please upload an unlocked PDF.",
                status_code=422,
            ) from exc
        if not decrypted:
            raise PdfExtractionError(
                "This PDF is password-protected. Please upload an unlocked PDF.",
                status_code=422,
            )

    page_texts: list[str] = []
    try:
        for page in reader.pages:
            extracted = (page.extract_text() or "").strip()
            if extracted:
                page_texts.append(extracted)
    except (FileNotDecryptedError, DependencyError) as exc:
        raise PdfExtractionError(
            "This PDF is encrypted and cannot be extracted without a password.",
            status_code=422,
        ) from exc
    except (PdfReadError, ValueError, RuntimeError) as exc:
        raise PdfExtractionError(
            f"Failed to extract text from PDF pages: {exc}", status_code=400
        ) from exc

    combined = "\n\n".join(page_texts).strip()
    if not combined:
        raise PdfExtractionError(
            "No extractable text was found in this PDF. Image-only or blank PDFs are not supported.",
            status_code=422,
        )

    return combined[:MAX_EXTRACTED_CHARS]
