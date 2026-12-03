# Day 64 — Image uploads

This is the Day 63 Addis Eats API extended with the Day 64 image-upload exercise.

## New endpoints

- `POST /api/v1/restaurants/:id/image`
- `POST /api/v1/dishes/:id/image`

Both require a JWT and either the `staff` role or the `restaurant` role for the restaurant that owns the target. Send multipart form data with one field named `file`. The maximum file size is 2 MiB.

## Install and run

```bash
npm install
npm run start:dev
```

Set `UPLOAD_DIR=./uploads` in `.env` (also shown in `.env.example`). `sharp` re-encodes accepted images into WebP variants; original uploads are never stored. Generated files are served under `/static/`.

## Postman

1. Log in as staff (`staff@addis-eats.et`) or the restaurant account for restaurant 1 (`meseret@yod.et`).
2. Copy the `accessToken` from the response.
3. Create a POST request such as `http://localhost:3000/api/v1/restaurants/1/image`.
4. Authorization → Bearer Token → paste the token.
5. Body → form-data → key `file`, change its type from Text to File, and select `starter/fixtures/valid.jpg`.
6. Send. Repeat with `/dishes/1/image`.

Do not manually set the multipart `Content-Type`; Postman supplies the boundary.

## Upload matrix

The fixtures and nine-call starter script are in `starter/`. From Git Bash:

```bash
TOKEN='staff-access-token' CUSTOMER_TOKEN='customer-access-token' ./starter/upload-matrix.sh
```

The script is a practice matrix; check actual status codes and response bodies. The expected statuses are described in the slide exercise. Use the staff token for the full matrix; the restaurant account can upload only to its own restaurant and dishes on that menu.

## Safety notes

- The database/in-memory repository stores generated keys, original display name, detected MIME type, and byte size—not a provider URL.
- The original filename is never used as a path.
- The storage adapter resolves and checks every path under the configured upload root.
- A failed second file write removes the first variant; a failed repository update removes both new variants. Old variants are removed after a successful replacement.
- The local in-memory repository resets on restart, so local files may remain orphaned after a restart. A production persistent repository needs a scheduled orphan sweep.
