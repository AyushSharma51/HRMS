# Storage service: stores employee photos in Supabase Storage.

# uuid4 makes unique file names; quote makes paths safe for URLs.
from uuid import uuid4
from urllib.parse import quote

# Async HTTP client.
import httpx

# Application settings (Supabase URL, key and bucket).
from app.core.config import settings


class SupabaseStorageService:
    MAX_FILE_SIZE = 1024 * 1024  # 1 MB

    # Accepted image types and the file extension for each.
    ALLOWED_MIME_TYPES = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
    }

    # Fail early if the configuration is missing.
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

        # The secret key is for server use only; never send it to the client.
        self.headers = {
            "apikey": settings.SUPABASE_SECRET_KEY,
            "Authorization": (
                f"Bearer {settings.SUPABASE_SECRET_KEY}"
            ),
        }

    # Checks size, type and the file's first bytes.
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

    # Uploads a photo and returns its path inside the bucket.
    async def upload_employee_photo(
        self,
        company_id: int,
        employee_id: int,
        content: bytes,
        content_type: str,
    ) -> str:
        self.validate_image(content, content_type)

        extension = self.ALLOWED_MIME_TYPES[content_type]
        # A random name avoids collisions between uploads.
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
        # Do not overwrite an existing file.
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                url,
                headers=headers,
                content=content,
            )
            # Raises an httpx error if the upload fails.
            response.raise_for_status()

        return storage_path

    # Returns a temporary URL for a stored file (1 hour by default).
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

            # Print details to help debug a failed request.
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

        # Turn a relative URL into a full one.
        if signed_url.startswith(("http://", "https://")):
            return signed_url

        if signed_url.startswith("/"):
            return f"{self.base_url}{signed_url}"

        return f"{self.storage_url}/{signed_url.lstrip('/')}"

    # Deletes a stored file.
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


# Shared instance, created when this module is imported.
storage_service = SupabaseStorageService()