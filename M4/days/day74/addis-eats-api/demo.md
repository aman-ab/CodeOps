# Addis Eats API — Assessment Demonstration

**Target:** 8–10 minutes. Open two browser tabs for step 6 before starting. Run the API with JSON logging so the request/job correlation can be shown.

## Before the clock starts

In a second PowerShell window:

```powershell
docker compose up -d redis
npm run build
New-Item -ItemType Directory -Force .\logs | Out-Null
$env:NODE_ENV = 'test'
node .\dist\main.js 2>&1 | Tee-Object -FilePath .\logs\app.log
```

Keep this server window open. `NODE_ENV=test` keeps Swagger available while using JSON logs. The development users and sample records are loaded during application startup; this project does not have a standalone `npm run seed` command.

## Eight steps

### 1. Start the application — proves it runs

**Do:** Show Redis running (`docker compose ps`) and the API listening on port 3000. The application is already running from the preparation above.

**Say:** “The API starts with its local dependencies. Development records are seeded during application startup.”

### 2. Authenticate and decode a token — proves authentication

**Do:** In the API PowerShell window or a second PowerShell window:

```powershell
$base = 'http://localhost:3000/api/v1'
$almaz = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body (@{email='almaz@example.et';password='Almaz-Passw0rd!'} | ConvertTo-Json)
$almazToken = $almaz.accessToken
node -e "const t=process.argv[1]; console.log(JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString()))" $almazToken
```

**Say:** “A JWT is signed, not encrypted. Its payload can be read, but changing it invalidates the signature.”

### 3. Place an order and trace the request ID — proves the core flow and jobs

**Do:** Place an order and capture the response header:

```powershell
$body = @{ customer='Almaz Bekele'; area='Bole'; restaurantId=1; lines=@(@{dishId=1;quantity=1}) } | ConvertTo-Json -Depth 5
$orderResponse = Invoke-WebRequest -Method Post -Uri "$base/orders" -Headers @{Authorization="Bearer $almazToken"} -ContentType 'application/json' -Body $body
$order = $orderResponse.Content | ConvertFrom-Json
$reqId = $orderResponse.Headers['x-request-id']
$order | Format-List
"Trace this request: $reqId"
Start-Sleep -Seconds 2
Select-String -Path .\logs\app.log -Pattern $reqId
```

Show the five structured records with the same `reqId`: `request received`, `order created`, `job queued`, `request handled`, and `background job completed`.

**Say:** “The same correlation ID follows the request into the BullMQ job, so the asynchronous email is not a black box.”

### 4. Try to read another customer's order — proves authorization

**Do:** Log in as Dawit and request Almaz's seeded order 1:

```powershell
$dawit = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body (@{email='dawit@example.et';password='Dawit-Passw0rd!'} | ConvertTo-Json)
try { Invoke-RestMethod -Uri "$base/orders/1" -Headers @{Authorization="Bearer $($dawit.accessToken)"} } catch { [int]$_.Exception.Response.StatusCode }
```

Expected result: `404`.

**Say:** “It is 404, not 403, because the API does not reveal whether another customer's order exists.”

### 5. Upload PHP text with a JPG filename — proves file content is untrusted

**Do:** The harmless test fixture is `bad-requests/shell.php`. It contains text, not a valid image. Log in as the Yod restaurant account, then upload the fixture while naming it `shell.jpg`:

```powershell
$meseret = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body (@{email='meseret@yod.et';password='Meseret-Passw0rd!'} | ConvertTo-Json)
curl.exe -i -X POST "$base/restaurants/1/image" -H "Authorization: Bearer $($meseret.accessToken)" -F "file=@bad-requests/shell.php;filename=shell.jpg;type=image/jpeg"
```

Expected result: `422`.

**Say:** “The server checks the file bytes, not the filename or the MIME type supplied by the client.”

### 6. Update a dish and prove room targeting — proves real-time isolation

**Do:** Open `http://localhost:3000/live/live.html` in two browser tabs.

- Tab A: log in as `meseret@yod.et` and paste the access token; leave Order ID blank.
- Tab B: log in as `kategna@addis-eats.et` and paste that access token; leave Order ID blank.
- Connect both tabs. In another PowerShell window, update Yod's dish 1:

```powershell
Invoke-RestMethod -Method Patch -Uri "$base/dishes/1" -Headers @{Authorization="Bearer $($meseret.accessToken)"} -ContentType 'application/json' -Body (@{priceSantim=33000} | ConvertTo-Json)
```

Expected result: Tab A receives `dish.updated`; Tab B does not.

**Say:** “The event is sent only to `restaurant:1`; it is not a global broadcast.”

### 7. Show the background work — proves the request path stays short

**Do:** Show the latest files under `tmp/mail` and the worker completion record in `logs/app.log`:

```powershell
Get-ChildItem .\tmp\mail | Sort-Object LastWriteTime -Descending | Select-Object -First 5
Select-String -Path .\logs\app.log -Pattern 'background job completed'
```

**Say:** “The HTTP request queues the work. The worker processes it separately and logs the completion with the originating request ID.”

### 8. Run the saved API collection — proves regression coverage

**Do:** With Redis and the API still running:

```powershell
npm run test:api
```

Show the Newman result and `reports/api-tests.html`. This exported collection currently contains 41 requests and 6 `pm.test` blocks; report its actual result rather than claiming the 89-assertion target has been met. Also show `SECURITY.md` and `docs/authz-matrix.md` for the separately recorded security and authorization checks.

**Say:** “The collection is a repeatable regression artifact; the security record documents the thirteen Day 73 checks.”

## If the live demonstration fails

Do not debug for several minutes in front of the reviewer. Read the error, state the likely cause, and move to the fallback: open the repository tree, `openapi.json`, the Postman collection's last report, `DESIGN.md`, `GAPS.md`, and `SECURITY.md`. Explain what each proves and what remains unverified.

## Six likely reviewer questions

1. **Why 404 rather than 403?** It prevents a caller from learning that another customer's order exists; the trade-off is that legitimate users receive less diagnostic detail.
2. **What if Redis stops?** New jobs cannot be reliably queued while Redis is unavailable. The API should surface the failure; Redis availability, persistence and monitoring are operational requirements.
3. **How do you know it is secure?** The project records the thirteen Day 73 negative-path checks and keeps the authorization matrix and regression artifacts. The checks must be rerun from the current clean clone before claiming a new verification run.
4. **What would you change?** I would replace the in-memory repositories with a database-backed adapter and migrations so data survives restarts and multiple API instances share state.
5. **What is missing?** Durable database storage, real payment processing, a standalone persistent seed command, and the other items listed in `GAPS.md`.
6. **Show the architecture.** Start with the layer diagram in Section 4 of `DESIGN.md`, then open `src/app.module.ts` to show global guards, interceptors, filters and feature modules.

## Rehearsal record

| Run | Duration | Problems found | Fixed before next run |
|---|---:|---|---|
| First | Not yet rehearsed | To be filled in locally | To be filled in locally |
| Second | Not yet rehearsed | To be filled in locally | To be filled in locally |

The second run should be under ten minutes. Do not mark this complete until both runs have actually happened.
