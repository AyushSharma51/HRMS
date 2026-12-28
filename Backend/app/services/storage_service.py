from uuid import uuid4
from urllib.parse import quote

import httpx

from app.core.config import settings


class SupabaseStorageService:
    MAX_FILE_SIZE = 1024 * 1024  # 1 MB

    ALLOWED_MIME_TYPES = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
    }

    def __init__(self) -> None:
        if not settings.SUPABASE_URL:
            raise RuntimeError(
                "Supabase project URL is not configured."
            )

        if not settings.SUPABASE_SECRET_KEY:
            raise RuntimeError(
                "SUPABASE_SECRET_KEY is not configured."
            )

        self.base_url = settings.SUPABASE_URL.rstrip("/")
        self.storage_url = f"{self.base_url}/storage/v1"
        self.bucket_name = settings.SUPABASE_STORAGE_BUCKET

        self.headers = {
            "apikey": settings.SUPABASE_SECRET_KEY,
            "Authorization": (
                f"Bearer {settings.SUPABASE_SECRET_KEY}"
            ),
        }

    @staticmethod
    def validate_image(
        content: bytes,
        content_type: str,
    ) -> None:
        if not content:
            raise ValueError("Uploaded image is empty.")

        if len(content) > SupabaseStorageService.MAX_FILE_SIZE:
            raise ValueError("Image cannot exceed 1 MB.")

        if content_type == "image/jpeg":
            valid = content.startswith(b"\xff\xd8\xff")

        elif content_type == "image/png":
            valid = content.startswith(
                b"\x89PNG\r\n\x1a\n"
            )

        elif content_type == "image/webp":
            valid = (
                len(content) >= 12
                and content[:4] == b"RIFF"
                and content[8:12] == b"WEBP"
            )

        else:
            raise ValueError(
                "Only JPEG, PNG and WebP images are allowed."
            )

        if not valid:
            raise ValueError(
                "File content does not match the declared image format."
            )

    async def upload_employee_photo(
        self,
        company_id: int,
        employee_id: int,
        content: bytes,
        content_type: str,
    ) -> str:
        self.validate_image(content, content_type)

        extension = self.ALLOWED_MIME_TYPES[content_type]
        filename = f"{uuid4().hex}.{extension}"

        storage_path = (
            f"company-{company_id}/"
            f"employee-{employee_id}/"
            f"{filename}"
        )

        encoded_path = quote(storage_path, safe="/")

        url = (
            f"{self.storage_url}/object/"
            f"{self.bucket_name}/{encoded_path}"
        )

        headers = {
            **self.headers,
            "Content-Type": content_type,
            "x-upsert": "false",
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                url,
                headers=headers,
                content=content,
            )
            response.raise_for_status()

        return storage_path

    async def create_signed_url(
        self,
        storage_path: str,
        expires_in: int = 3600,
    ) -> str:
        encoded_path = quote(storage_path, safe="/")

        url = (
            f"{self.storage_url}/object/sign/"
            f"{self.bucket_name}/{encoded_path}"
        )

        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.post(
                url,
                headers=self.headers,
                json={"expiresIn": expires_in},
            )

            if response.is_error:
                print("Supabase signed URL error:")
                print("Status:", response.status_code)
                print("Response:", response.text)

            response.raise_for_status()

        signed_url = response.json().get("signedURL")

        if not signed_url:
            raise RuntimeError(
                "Supabase did not return a signed URL."
            )

        if signed_url.startswith(("http://", "https://")):
            return signed_url

        if signed_url.startswith("/"):
            return f"{self.base_url}{signed_url}"

        return f"{self.storage_url}/{signed_url.lstrip('/')}"

    async def delete_employee_photo(
        self,
        storage_path: str,
    ) -> None:
        url = (
            f"{self.storage_url}/object/"
            f"{self.bucket_name}"
        )

        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.delete(
                url,
                headers=self.headers,
                json={"prefixes": [storage_path]},
            )
            response.raise_for_status()


storage_service = SupabaseStorageService()
