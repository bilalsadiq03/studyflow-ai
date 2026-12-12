import fitz


def extract_pdf_text(file_content: bytes):
    """
    Extract text from a PDF using PyMuPDF.
    """

    try:
        pdf = fitz.open(
            stream=file_content,
            filetype="pdf"
        )

        if pdf.is_encrypted:
            pdf.close()
            raise ValueError("Password-protected PDFs are not supported.")

        page_count = len(pdf)

        if page_count == 0:
            pdf.close()
            raise ValueError("The PDF contains no pages.")

        if page_count > 100:
            pdf.close()
            raise ValueError("PDF cannot contain more than 100 pages.")

        extracted_pages = []

        for page_number, page in enumerate(pdf, start=1):
            page_text = page.get_text("text").strip()

            if page_text:
                extracted_pages.append(
                    f"--- Page {page_number} ---\n{page_text}"
                )

        pdf.close()

        extracted_text = "\n\n".join(extracted_pages)

        if not extracted_text.strip():
            raise ValueError(
                "No readable text found. This may be a scanned PDF."
            )

        return {
            "page_count": page_count,
            "extracted_text": extracted_text
        }

    except ValueError:
        raise

    except Exception as error:
        raise ValueError(
            f"Unable to process PDF: {str(error)}"
        )
